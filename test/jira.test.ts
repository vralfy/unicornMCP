import { basicAuth, bearerAuth, defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { callTool, callToolJson, createFakeMcp, createTestConfig } from "./helpers/moduleHarness";

// jira-client and postman-request are mocked: the tests check which Jira API methods the tools call
// and that requests get the proxy setting.
const jiraInstance: Record<string, jest.Mock> = {};
const JiraApiMock = jest.fn().mockImplementation(() => jiraInstance);
// Regular functions (not arrows), so the modules can call them with "new"
jest.mock("jira-client", () => ({ __esModule: true, default: function (...args: any[]) { return JiraApiMock(...args); } }));
const postmanRequestMock = jest.fn();
jest.mock("postman-request", () => ({ __esModule: true, default: function (...args: any[]) { return postmanRequestMock(...args); } }));

import { mcpJira } from "../mods/jira";

describe("mcpJira", () => {
  const server = { host: 'jira.example.com/jira', username: 'uni', password: 'secret' };
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;

  beforeEach(async () => {
    JiraApiMock.mockClear();
    postmanRequestMock.mockReset();
    for (const method of ['getCurrentUser', 'getProject', 'findIssue', 'getIssueChangelog', 'getBoard', 'getLastSprintForRapidView',
      'getSprintIssues', 'listTransitions', 'getComments', 'getIssueWorklogs', 'searchJira']) {
      jiraInstance[method] = jest.fn().mockResolvedValue({ method });
    }
    ({ config } = createTestConfig({ secrets: { jira: { server } } }));
    mcp = createFakeMcp();
    await mcpJira.register(config, mcp, undefined);
  });

  it("rejects without server config", async () => {
    const { config } = createTestConfig();
    await expect(mcpJira.register(config, createFakeMcp(), undefined)).rejects.toThrow('No Jira server config found');
  });

  it("creates the client with defaults and the server config", () => {
    expect(JiraApiMock).toHaveBeenCalledWith(expect.objectContaining({
      protocol: 'https', apiVersion: 2, strictSSL: true, ...server, request: expect.any(Function),
    }));
  });

  it.each([
    ['jirauser', {}, 'getCurrentUser', []],
    ['jiraproject', { projectId: 'UNI' }, 'getProject', ['UNI']],
    ['jiratickethistory', { ticketId: 'UNI-1' }, 'getIssueChangelog', ['UNI-1']],
    ['jiraboard', { boardId: '3' }, 'getBoard', ['3']],
    ['jiralatestsprint', { boardId: '3' }, 'getLastSprintForRapidView', ['3']],
    ['jirasprintissues', { boardId: '3', sprintId: '9' }, 'getSprintIssues', ['3', '9']],
    ['jiratransitions', { ticketId: 'UNI-1' }, 'listTransitions', ['UNI-1']],
    ['jiracomments', { ticketId: 'UNI-1' }, 'getComments', ['UNI-1']],
    ['jiraworklogs', { ticketId: 'UNI-1' }, 'getIssueWorklogs', ['UNI-1']],
    ['jirasearch', { jql: 'assignee = currentUser()' }, 'searchJira', ['assignee = currentUser()']],
  ])("%s %j calls jira.%s", async (tool, args, method, expectedArgs) => {
    expect(await callToolJson(mcp, tool, args)).toEqual({ method });
    expect(jiraInstance[method as string]).toHaveBeenCalledWith(...(expectedArgs as any[]));
  });

  describe("jiraticket", () => {
    it("adds the browse URL", async () => {
      jiraInstance['findIssue'].mockResolvedValue({ key: 'UNI-1', fields: {} });
      const ticket = await callToolJson(mcp, 'jiraticket', { ticketId: 'UNI-1' });
      expect(ticket.url).toBe('https://jira.example.com/jira/browse/UNI-1');
    });

    it("resolves the parent chain", async () => {
      jiraInstance['findIssue'].mockImplementation(async (key: string) => ({
        'UNI-3': { key: 'UNI-3', fields: { parent: { key: 'UNI-2' } } },
        'UNI-2': { key: 'UNI-2', fields: { parent: { key: 'UNI-1' } } },
        'UNI-1': { key: 'UNI-1', fields: {} },
      })[key]);
      const ticket = await callToolJson(mcp, 'jiraticket', { ticketId: 'UNI-3' });
      expect(ticket.parent.key).toBe('UNI-2');
      expect(ticket.parent.url).toBe('https://jira.example.com/jira/browse/UNI-2');
      expect(ticket.parent.parent.key).toBe('UNI-1');
      expect(ticket.parent.parent.parent).toBeUndefined();
    });
  });

  it("returns Jira errors as tool text", async () => {
    jiraInstance['getProject'].mockRejectedValue(new Error('Project does not exist'));
    expect(await callTool(mcp, 'jiraproject', { projectId: 'NOPE' })).toBe('Project does not exist');
  });

  describe("request function (proxy)", () => {
    const requestFn = () => JiraApiMock.mock.calls[0][0].request;

    it("disables the proxy explicitly when going direct", async () => {
      postmanRequestMock.mockImplementation((opts, cb) => cb(null, { statusCode: 200, body: { ok: true } }));
      await expect(requestFn()({ uri: 'https://jira.example.com/jira/rest/api/2/myself' })).resolves.toEqual({ ok: true });
      expect(postmanRequestMock.mock.calls[0][0]).toEqual(expect.objectContaining({ proxy: null }));
      expect(config.proxy.uriFor).toHaveBeenCalledWith('jira', 'https://jira.example.com/jira');
    });

    it("passes the proxy URI when routed via proxy", async () => {
      config.proxy.uriFor.mockReturnValue('http://proxy:8080');
      JiraApiMock.mockClear();
      await mcpJira.register(config, createFakeMcp(), undefined);
      postmanRequestMock.mockImplementation((opts, cb) => cb(null, { statusCode: 200, body: {} }));
      await requestFn()({ uri: 'x' });
      expect(postmanRequestMock.mock.calls[0][0].proxy).toBe('http://proxy:8080');
    });

    it("rejects with the body on HTTP errors and with the error on network failures", async () => {
      postmanRequestMock.mockImplementationOnce((opts, cb) => cb(null, { statusCode: 404, body: { errorMessages: ['nope'] } }));
      await expect(requestFn()({ uri: 'x' })).rejects.toEqual({ errorMessages: ['nope'] });
      postmanRequestMock.mockImplementationOnce((opts, cb) => cb(new Error('ECONNREFUSED')));
      await expect(requestFn()({ uri: 'x' })).rejects.toThrow('ECONNREFUSED');
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/jira.ts - only runs with jira.server credentials in secrets.json 🦄
  const config = loadTestConfig();
  const server = config.secrets?.jira?.server;
  const protocol = server?.protocol ?? 'https';
  const apiVersion = server?.apiVersion ?? 2;

  defineConnectionSuite({
    title: "Jira connection",
    module: 'jira',
    config,
    skipReason: !server?.host || !(server.bearer || (server.username && server.password)) ? 'no jira.server credentials in secrets.json' : null,
    targets: server?.host ? [{
      label: 'Jira',
      baseUrl: `${protocol}://${server.host}`,
      path: `/rest/api/${apiVersion}/myself`,
      auths: [
        ...basicAuth('basic (username/password)', server.username, server.password),
        ...bearerAuth('bearer (token)', server.bearer),
        // Data Center personal access tokens are often stored as "password"
        ...(!server.bearer ? bearerAuth('bearer (password as PAT)', server.password) : []),
      ],
    }] : [],
  });
}
