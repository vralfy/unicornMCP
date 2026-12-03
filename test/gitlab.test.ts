import { bearerAuth, defineConnectionSuite, headerAuth, loadTestConfig } from "./helpers/connectionProbe";
import { mcpGitlab } from "../mods/gitlab";
import { callTool, callToolJson, createFakeMcp, createTestConfig, fetchedUrl, jsonResponse, textResponse } from "./helpers/moduleHarness";

describe("mcpGitlab", () => {
  const host = 'https://gitlab.example.com';
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig({ secrets: { gitlab: { server: { host, token: 'glpat-123' } } } }));
    mcp = createFakeMcp();
    await mcpGitlab.register(config, mcp, undefined);
  });

  it("rejects without server config", async () => {
    const { config } = createTestConfig();
    await expect(mcpGitlab.register(config, createFakeMcp(), undefined)).rejects.toThrow('No Gitlab configuration found');
  });

  it("registers all tools", () => {
    expect(Object.keys(mcp.tools).sort()).toEqual([
      'gitlabfile', 'gitlabjoblog', 'gitlabmergerequest', 'gitlabmergerequestdiffs', 'gitlabmergerequestnotes',
      'gitlabmergerequests', 'gitlabpipelinejobs', 'gitlabpipelines', 'gitlabprojects', 'gitlabusers',
    ]);
  });

  it("sends the token as PRIVATE-TOKEN through the gitlab proxy route", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await callTool(mcp, 'gitlabusers');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('gitlab');
    expect(fetchMock.mock.calls[0][1].headers['PRIVATE-TOKEN']).toBe('glpat-123');
  });

  it("lists projects with membership and paging defaults", async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: 1, name: 'unicorn' }]));
    const projects = await callToolJson(mcp, 'gitlabprojects', { search: 'uni' });
    const url = fetchedUrl(fetchMock);
    expect(url.origin + url.pathname).toBe(host + '/api/v4/projects');
    expect(url.searchParams.get('membership')).toBe('true');
    expect(url.searchParams.get('per_page')).toBe('100');
    expect(url.searchParams.get('search')).toBe('uni');
    expect(projects).toEqual([{ id: 1, name: 'unicorn' }]);
  });

  it("lists pipelines of a project path with filters", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await callTool(mcp, 'gitlabpipelines', { projectId: 'group/project', ref: 'main', status: 'failed' });
    const url = fetchedUrl(fetchMock);
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v4/projects/group%2Fproject/pipelines?');
    expect(url.searchParams.get('ref')).toBe('main');
    expect(url.searchParams.get('status')).toBe('failed');
    expect(url.searchParams.has('projectId')).toBe(false);
  });

  it("lists merge requests assigned to me and open by default", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await callTool(mcp, 'gitlabmergerequests');
    const url = fetchedUrl(fetchMock);
    expect(url.pathname).toBe('/api/v4/merge_requests');
    expect(url.searchParams.get('scope')).toBe('assigned_to_me');
    expect(url.searchParams.get('state')).toBe('opened');
    expect(url.searchParams.has('search')).toBe(false);
  });

  it.each([
    ['gitlabmergerequest', { projectId: '5', mergeRequestIid: '12' }, '/api/v4/projects/5/merge_requests/12'],
    ['gitlabmergerequestdiffs', { projectId: '5', mergeRequestIid: '12' }, '/api/v4/projects/5/merge_requests/12/diffs'],
    ['gitlabmergerequestnotes', { projectId: '5', mergeRequestIid: '12' }, '/api/v4/projects/5/merge_requests/12/notes'],
    ['gitlabpipelinejobs', { projectId: '5', pipelineId: '99' }, '/api/v4/projects/5/pipelines/99/jobs'],
  ])("%s calls %s", async (tool, args, expectedPath) => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }));
    expect(await callToolJson(mcp, tool, args)).toEqual({ ok: true });
    expect(fetchedUrl(fetchMock).pathname).toBe(expectedPath);
  });

  it("sorts merge request notes ascending", async () => {
    fetchMock.mockResolvedValue(jsonResponse([]));
    await callTool(mcp, 'gitlabmergerequestnotes', { projectId: '5', mergeRequestIid: '12' });
    expect(fetchedUrl(fetchMock).searchParams.get('sort')).toBe('asc');
  });

  it("returns a short job log unchanged", async () => {
    fetchMock.mockResolvedValue(textResponse('build ok'));
    expect(await callTool(mcp, 'gitlabjoblog', { projectId: '5', jobId: '7' })).toBe('build ok');
    expect(String(fetchMock.mock.calls[0][0])).toBe(host + '/api/v4/projects/5/jobs/7/trace');
  });

  it("keeps only the end of a long job log", async () => {
    const log = 'a'.repeat(40000) + 'THE ERROR';
    fetchMock.mockResolvedValue(textResponse(log));
    const text = await callTool(mcp, 'gitlabjoblog', { projectId: '5', jobId: '7' });
    expect(text).toMatch(/^\[\.\.\. log truncated, showing last 30000 of 40009 characters \.\.\.\]\n/);
    expect(text.endsWith('THE ERROR')).toBe(true);
  });

  it("returns raw file content for a path and ref", async () => {
    fetchMock.mockResolvedValue(textResponse('# README'));
    const text = await callTool(mcp, 'gitlabfile', { projectId: '5', filePath: 'docs/README.md', ref: 'dev' });
    expect(text).toBe('# README');
    expect(String(fetchMock.mock.calls[0][0])).toContain('/repository/files/docs%2FREADME.md/raw?');
    expect(fetchedUrl(fetchMock).searchParams.get('ref')).toBe('dev');
  });

  it.each([
    [401, '{"message":"401 Unauthorized"}', 'gitlabusers', {}, 'users'],
    [404, '{"message":"404 Project Not Found"}', 'gitlabmergerequest', { projectId: 'nope', mergeRequestIid: '1' }, 'projects/nope/merge_requests/1'],
    [404, 'not found', 'gitlabjoblog', { projectId: '5', jobId: '7' }, 'projects/5/jobs/7/trace'],
  ])("reports HTTP %i as error instead of returning it as data", async (status, body, tool, args, apiPath) => {
    fetchMock.mockResolvedValue(textResponse(body, status));
    expect(await callTool(mcp, tool, args)).toBe(`GitLab HTTP ${status} for ${host}/api/v4/${apiPath}: ${body}`);
    expect(config.error).toHaveBeenCalled();
  });

  it("does not leak the token into error messages", async () => {
    fetchMock.mockResolvedValue(textResponse('denied', 403));
    expect(await callTool(mcp, 'gitlabusers')).not.toContain('glpat-123');
  });

  it("returns network errors as tool text instead of crashing", async () => {
    fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED'));
    expect(await callTool(mcp, 'gitlabusers')).toBe('connect ECONNREFUSED');
    expect(config.error).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/gitlab.ts - only runs with gitlab.server credentials in secrets.json 🦄
  const config = loadTestConfig();
  const server = config.secrets?.gitlab?.server;

  defineConnectionSuite({
    title: "GitLab connection",
    module: 'gitlab',
    config,
    skipReason: !server?.host || !(server.token || server.oauthToken) ? 'no gitlab.server host/token in secrets.json' : null,
    targets: server?.host ? [{
      label: 'GitLab',
      baseUrl: server.host,
      path: '/api/v4/user',
      auths: [
        // mods/gitlab.ts sends the token as PRIVATE-TOKEN
        ...headerAuth('PRIVATE-TOKEN (token)', 'PRIVATE-TOKEN', server.token),
        ...bearerAuth('bearer (token)', server.token),
        ...bearerAuth('bearer (oauthToken)', server.oauthToken),
      ],
    }] : [],
  });
}
