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
    // No future sprints unless a test sets some
    jiraInstance['getAllSprints'] = jest.fn().mockResolvedValue({ values: [] });
    for (const method of ['getCurrentUser', 'getProject', 'findIssue', 'getIssueChangelog', 'getBoard', 'getLastSprintForRapidView',
      'getSprintIssues', 'listTransitions', 'getComments', 'getIssueWorklogs', 'searchJira', 'getIssuesForBacklog', 'getBoardIssuesForSprint']) {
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

  describe("jirateambacklog", () => {
    const backlog = {
      total: 120,
      issues: [{
        key: 'UNI-7',
        fields: {
          summary: 'Glitter pipeline', issuetype: { name: 'Story' }, status: { name: 'Offen' }, priority: { name: '3' },
          assignee: { displayName: 'Uni Corn' }, labels: ['DEVOPS'], fixVersions: [{ name: 'R1' }], customfield_99: 'dropped',
        },
      }, {
        key: 'UNI-8',
        fields: { summary: 'Unassigned', issuetype: { name: 'Bug' }, status: { name: 'Offen' }, priority: { name: '2' } },
      }],
    };

    const registerWith = async (overrides: Record<string, any>) => {
      ({ config } = createTestConfig({ secrets: { jira: { server } }, ...overrides }));
      mcp = createFakeMcp();
      await mcpJira.register(config, mcp, undefined);
    };

    it("is registered as tool", () => {
      expect(mcp.tools['jirateambacklog']).toBeDefined();
    });

    it("needs a board when no default is configured", async () => {
      expect(await callTool(mcp, 'jirateambacklog')).toContain('No board given');
      expect(jiraInstance['getIssuesForBacklog']).not.toHaveBeenCalled();
    });

    it("loads the backlog of the default board from config.json and returns a compact list", async () => {
      await registerWith({ jira: { teamBoardId: 3413 } });
      jiraInstance['getIssuesForBacklog'].mockResolvedValue(backlog);
      const result = await callToolJson(mcp, 'jirateambacklog');
      expect(jiraInstance['getIssuesForBacklog']).toHaveBeenCalledWith('3413', 0, 50,
        'issuetype not in subTaskIssueTypes() AND assignee is EMPTY', true, 'summary,issuetype,status,priority,assignee,labels,fixVersions');
      expect(jiraInstance['getAllSprints']).toHaveBeenCalledWith('3413', 0, 50, 'future');
      expect(result).toEqual({
        boardId: '3413',
        total: 120,
        shown: 2,
        futureSprints: [],
        backlogTotal: 120,
        issues: [
          { key: 'UNI-7', summary: 'Glitter pipeline', type: 'Story', status: 'Offen', priority: '3', assignee: 'Uni Corn', labels: ['DEVOPS'], fixVersions: ['R1'], sprint: null, url: 'https://jira.example.com/jira/browse/UNI-7' },
          { key: 'UNI-8', summary: 'Unassigned', type: 'Bug', status: 'Offen', priority: '2', assignee: null, labels: [], fixVersions: [], sprint: null, url: 'https://jira.example.com/jira/browse/UNI-8' },
        ],
      });
    });

    describe("future sprints", () => {
      const issue = (key: string) => ({ key, fields: { summary: key } });
      const sprints = { values: [{ id: 11, name: 'Sprint A', startDate: '2026-12-02' }, { id: 12, name: 'Sprint B' }] };

      beforeEach(async () => {
        await registerWith({ jira: { teamBoardId: 3413 } });
        jiraInstance['getAllSprints'].mockResolvedValue(sprints);
        jiraInstance['getBoardIssuesForSprint'].mockImplementation(async (board: string, sprintId: string) =>
          ({ '11': { total: 2, issues: [issue('A-1'), issue('A-2')] }, '12': { total: 1, issues: [issue('B-1')] } })[sprintId]);
        jiraInstance['getIssuesForBacklog'].mockResolvedValue({ total: 3, issues: [issue('BL-1'), issue('BL-2'), issue('BL-3')] });
      });

      it("lists the planned sprints first in their order, then the backlog, like Jira's backlog view", async () => {
        const result = await callToolJson(mcp, 'jirateambacklog');
        expect(result.issues.map((i: any) => [i.key, i.sprint])).toEqual([
          ['A-1', 'Sprint A'], ['A-2', 'Sprint A'], ['B-1', 'Sprint B'], ['BL-1', null], ['BL-2', null], ['BL-3', null],
        ]);
        expect(result.futureSprints).toEqual([
          { id: 11, name: 'Sprint A', startDate: '2026-12-02', total: 2 },
          { id: 12, name: 'Sprint B', startDate: null, total: 1 },
        ]);
        expect(result.total).toBe(6);
        expect(result.backlogTotal).toBe(3);
      });

      it("applies the same filters to the sprint issues", async () => {
        await callTool(mcp, 'jirateambacklog', { tags: 'FE', boardId: '7' });
        const expectedJql = 'issuetype not in subTaskIssueTypes() AND assignee is EMPTY AND labels = "FE"';
        expect(jiraInstance['getBoardIssuesForSprint']).toHaveBeenCalledWith('7', '11', 0, 50, expectedJql, true, expect.any(String));
        expect(jiraInstance['getBoardIssuesForSprint']).toHaveBeenCalledWith('7', '12', 0, 50, expectedJql, true, expect.any(String));
        expect(jiraInstance['getIssuesForBacklog']).toHaveBeenCalledWith('7', 0, 50, expectedJql, true, expect.any(String));
      });

      it("applies maxResults to the combined list but counts everything", async () => {
        const result = await callToolJson(mcp, 'jirateambacklog', { maxResults: 4 });
        expect(result.issues.map((i: any) => i.key)).toEqual(['A-1', 'A-2', 'B-1', 'BL-1']);
        expect(result.shown).toBe(4);
        expect(result.total).toBe(6);
      });

      it("lists only the backlog itself with includeFutureSprints: false", async () => {
        const result = await callToolJson(mcp, 'jirateambacklog', { includeFutureSprints: false });
        expect(jiraInstance['getAllSprints']).not.toHaveBeenCalled();
        expect(jiraInstance['getBoardIssuesForSprint']).not.toHaveBeenCalled();
        expect(result.issues.map((i: any) => i.key)).toEqual(['BL-1', 'BL-2', 'BL-3']);
        expect(result.futureSprints).toBeUndefined();
        expect(result.total).toBe(3);
      });

      it("includes the future sprints in the resources too", async () => {
        const result = await mcp.resources['jirateambacklogresource'].handler(new URL('jira://teambacklog'), {});
        expect(JSON.parse(result.contents[0].text).issues).toHaveLength(6);
      });

      it("names the sprint when loading it fails", async () => {
        jiraInstance['getBoardIssuesForSprint'].mockRejectedValue({ errorMessages: ['Sprint gone'] });
        expect(await callTool(mcp, 'jirateambacklog')).toBe('Loading sprint "Sprint A" of board 3413 failed: Sprint gone');
      });
    });

    it("reads the default board from secrets.json too and mentions it in the description", async () => {
      await registerWith({ secrets: { jira: { server, teamBoardId: '42' } } });
      expect(mcp.tools['jirateambacklog'].meta.description).toContain('Defaults to board 42');
      jiraInstance['getIssuesForBacklog'].mockResolvedValue({ total: 0, issues: [] });
      await callTool(mcp, 'jirateambacklog');
      expect(jiraInstance['getIssuesForBacklog'].mock.calls[0][0]).toBe('42');
    });

    it("passes board, JQL filter and max results", async () => {
      await registerWith({ jira: { teamBoardId: 3413 } });
      jiraInstance['getIssuesForBacklog'].mockResolvedValue({ total: 0, issues: [] });
      await callTool(mcp, 'jirateambacklog', { boardId: '7', jql: 'priority = 2 OR labels = X', maxResults: 10 });
      expect(jiraInstance['getIssuesForBacklog']).toHaveBeenCalledWith('7', 0, 10,
        'issuetype not in subTaskIssueTypes() AND assignee is EMPTY AND (priority = 2 OR labels = X)', true, expect.any(String));
    });

    describe("filters", () => {
      const jqlFor = async (args: any) => {
        jiraInstance['getIssuesForBacklog'].mockClear().mockResolvedValue({ total: 0, issues: [] });
        await callTool(mcp, 'jirateambacklog', args);
        return jiraInstance['getIssuesForBacklog'].mock.calls[0][3];
      };

      beforeEach(() => registerWith({ jira: { teamBoardId: 3413 } }));

      it("lists assigned issues only on request", async () => {
        expect(await jqlFor({ assigned: true })).toBe('issuetype not in subTaskIssueTypes()');
        expect(await jqlFor({ assigned: false })).toBe('issuetype not in subTaskIssueTypes() AND assignee is EMPTY');
      });

      it("lists sub-tasks only on request", async () => {
        expect(await jqlFor({ includeSubtasks: true })).toBe('assignee is EMPTY');
        expect(await jqlFor({ includeSubtasks: true, assigned: true })).toBeUndefined();
        expect(await jqlFor({ includeSubtasks: true, assigned: true, jql: 'labels = X' })).toBe('(labels = X)');
      });

      it("filters by a single tag", async () => {
        expect(await jqlFor({ assigned: true, tags: 'DEVOPS' })).toBe('issuetype not in subTaskIssueTypes() AND labels = "DEVOPS"');
      });

      it("requires all of several tags and ignores empty ones", async () => {
        expect(await jqlFor({ assigned: true, includeSubtasks: true, tags: ['DEVOPS', ' ', 'Q1'] })).toBe('labels = "DEVOPS" AND labels = "Q1"');
      });

      it("quotes tags so they cannot break the JQL", async () => {
        expect(await jqlFor({ assigned: true, includeSubtasks: true, tags: 'a" OR project = X OR labels = "b' }))
          .toBe('labels = "a\\" OR project = X OR labels = \\"b"');
      });
    });

    describe("resources", () => {
      it("offers only the board template without a default board", () => {
        expect(mcp.resources['jirateambacklogresource']).toBeUndefined();
        expect(mcp.resources['jirateambacklogofboardresource'].uri.uriTemplate.toString()).toBe('jira://teambacklogofboard/{boardId}');
      });

      it("offers the default board as fixed URI", async () => {
        await registerWith({ jira: { teamBoardId: 3413 } });
        expect(mcp.resources['jirateambacklogresource'].uri).toBe('jira://teambacklog');
        jiraInstance['getIssuesForBacklog'].mockResolvedValue(backlog);
        const result = await mcp.resources['jirateambacklogresource'].handler(new URL('jira://teambacklog'), {});
        expect(JSON.parse(result.contents[0].text).issues.map((i: any) => i.key)).toEqual(['UNI-7', 'UNI-8']);
        expect(jiraInstance['getIssuesForBacklog']).toHaveBeenCalledWith('3413', 0, 50,
          'issuetype not in subTaskIssueTypes() AND assignee is EMPTY', true, expect.any(String));
      });

      it("loads the backlog of the board from the template URI", async () => {
        jiraInstance['getIssuesForBacklog'].mockResolvedValue({ total: 0, issues: [] });
        const result = await mcp.resources['jirateambacklogofboardresource'].handler(new URL('jira://teambacklogofboard/77'), { boardId: '77' });
        expect(JSON.parse(result.contents[0].text)).toEqual({ boardId: '77', total: 0, shown: 0, futureSprints: [], backlogTotal: 0, issues: [] });
        expect(jiraInstance['getIssuesForBacklog'].mock.calls[0][0]).toBe('77');
      });
    });

    it("turns Jira error bodies into a readable message", async () => {
      await registerWith({ jira: { teamBoardId: 3413 } });
      jiraInstance['getIssuesForBacklog'].mockRejectedValue({ errorMessages: ['Board does not support backlog'] });
      expect(await callTool(mcp, 'jirateambacklog')).toBe('Loading the backlog of board 3413 failed: Board does not support backlog');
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
