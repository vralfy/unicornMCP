import { basicAuth, defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpSonarqube } from "../mods/sonarqube";
import { callTool, callToolJson, createFakeMcp, createTestConfig, fetchedUrl, jsonResponse, textResponse } from "./helpers/moduleHarness";

describe("mcpSonarqube", () => {
  const host = 'https://sonar.example.com';
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig({ secrets: { sonarqube: { server: { host: host + '/', token: 'squ_123' } } } }));
    mcp = createFakeMcp();
    await mcpSonarqube.register(config, mcp, undefined);
  });

  it("rejects without server config", async () => {
    const { config } = createTestConfig();
    await expect(mcpSonarqube.register(config, createFakeMcp(), undefined)).rejects.toThrow('No Sonarqube configuration found');
  });

  it("registers all tools", () => {
    expect(Object.keys(mcp.tools).sort()).toEqual([
      'sonarqubehotspots', 'sonarqubeissues', 'sonarqubemeasures', 'sonarqubeprojects', 'sonarqubequalitygate', 'sonarquberule',
    ]);
  });

  it("sends the token as basic auth through the sonarqube proxy route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ components: [] }));
    await callTool(mcp, 'sonarqubeprojects');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('sonarqube');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Basic ' + Buffer.from('squ_123:').toString('base64'));
  });

  it("uses username and password when no token is given", async () => {
    const { config, fetchMock } = createTestConfig({ secrets: { sonarqube: { server: { host, username: 'u', password: 'p' } } } });
    const mcp = createFakeMcp();
    await mcpSonarqube.register(config, mcp, undefined);
    fetchMock.mockResolvedValue(jsonResponse({ components: [] }));
    await callTool(mcp, 'sonarqubeprojects');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Basic ' + Buffer.from('u:p').toString('base64'));
  });

  it("lists projects via components/search and keeps only key and name", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ paging: { total: 1 }, components: [{ key: 'uni', name: 'Unicorn', qualifier: 'TRK', project: 'uni' }] }));
    const result = await callToolJson(mcp, 'sonarqubeprojects', { search: 'uni' });
    const url = fetchedUrl(fetchMock);
    expect(url.origin + url.pathname).toBe(host + '/api/components/search');
    expect(url.searchParams.get('qualifiers')).toBe('TRK');
    expect(url.searchParams.get('q')).toBe('uni');
    expect(result).toEqual({ total: 1, projects: [{ key: 'uni', name: 'Unicorn' }] });
  });

  it("returns the quality gate status for a pull request", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ projectStatus: { status: 'ERROR', conditions: [] } }));
    expect(await callToolJson(mcp, 'sonarqubequalitygate', { projectKey: 'uni', pullRequest: '42' })).toEqual({ status: 'ERROR', conditions: [] });
    const url = fetchedUrl(fetchMock);
    expect(url.pathname).toBe('/api/qualitygates/project_status');
    expect(url.searchParams.get('projectKey')).toBe('uni');
    expect(url.searchParams.get('pullRequest')).toBe('42');
    expect(url.searchParams.has('branch')).toBe(false);
  });

  it("flattens measures incl. new code period values", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ component: { key: 'uni', measures: [
      { metric: 'coverage', value: '81.5' },
      { metric: 'new_coverage', period: { index: 1, value: '90.0' } },
    ] } }));
    const result = await callToolJson(mcp, 'sonarqubemeasures', { projectKey: 'uni', branch: 'dev' });
    const url = fetchedUrl(fetchMock);
    expect(url.pathname).toBe('/api/measures/component');
    expect(url.searchParams.get('component')).toBe('uni');
    expect(url.searchParams.get('branch')).toBe('dev');
    expect(url.searchParams.get('metricKeys')).toContain('coverage');
    expect(result).toEqual({ project: 'uni', measures: { coverage: '81.5', new_coverage: '90.0' } });
  });

  it("passes custom metric keys", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ component: { measures: [] } }));
    await callTool(mcp, 'sonarqubemeasures', { projectKey: 'uni', metricKeys: 'ncloc' });
    expect(fetchedUrl(fetchMock).searchParams.get('metricKeys')).toBe('ncloc');
  });

  it("lists unresolved issues with filters and a compact shape", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ paging: { total: 250 }, issues: [
      { key: 'AX1', rule: 'ts:S1854', severity: 'MAJOR', type: 'CODE_SMELL', component: 'uni:src/app.ts', line: 7, message: 'Remove this useless assignment', status: 'OPEN', effort: '5min', flows: [], textRange: {} },
    ] }));
    const result = await callToolJson(mcp, 'sonarqubeissues', { projectKey: 'uni', severities: 'MAJOR', types: 'CODE_SMELL', newCodeOnly: true });
    const url = fetchedUrl(fetchMock);
    expect(url.pathname).toBe('/api/issues/search');
    expect(url.searchParams.get('componentKeys')).toBe('uni');
    expect(url.searchParams.get('resolved')).toBe('false');
    expect(url.searchParams.get('severities')).toBe('MAJOR');
    expect(url.searchParams.get('types')).toBe('CODE_SMELL');
    expect(url.searchParams.get('inNewCodePeriod')).toBe('true');
    expect(result).toEqual({ total: 250, shown: 1, issues: [
      { key: 'AX1', rule: 'ts:S1854', severity: 'MAJOR', type: 'CODE_SMELL', file: 'src/app.ts', line: 7, message: 'Remove this useless assignment', status: 'OPEN', effort: '5min' },
    ] });
  });

  it("lists hotspots to review by default", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ paging: { total: 0 }, hotspots: [] }));
    await callTool(mcp, 'sonarqubehotspots', { projectKey: 'uni' });
    const url = fetchedUrl(fetchMock);
    expect(url.pathname).toBe('/api/hotspots/search');
    expect(url.searchParams.get('status')).toBe('TO_REVIEW');
  });

  it("returns a rule description", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ rule: { key: 'ts:S1854', name: 'Unused assignments' } }));
    expect(await callToolJson(mcp, 'sonarquberule', { ruleKey: 'ts:S1854' })).toEqual({ key: 'ts:S1854', name: 'Unused assignments' });
    expect(fetchedUrl(fetchMock).searchParams.get('key')).toBe('ts:S1854');
  });

  it("reports HTTP errors without leaking the token", async () => {
    fetchMock.mockResolvedValue(textResponse('{"errors":[{"msg":"Component key \'nope\' not found"}]}', 404));
    const text = await callTool(mcp, 'sonarqubequalitygate', { projectKey: 'nope' });
    expect(text).toMatch(/^SonarQube HTTP 404 for https:\/\/sonar\.example\.com\/api\/qualitygates\/project_status: /);
    expect(text).not.toContain('squ_123');
    expect(config.error).toHaveBeenCalled();
  });

  it("returns network errors as tool text instead of crashing", async () => {
    fetchMock.mockRejectedValue(new Error('connect ECONNREFUSED'));
    expect(await callTool(mcp, 'sonarqubeprojects')).toBe('connect ECONNREFUSED');
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/sonarqube.ts - only runs with sonarqube.server credentials in secrets.json 🦄
  const config = loadTestConfig();
  const server = config.secrets?.sonarqube?.server;

  defineConnectionSuite({
    title: "SonarQube connection",
    module: 'sonarqube',
    config,
    skipReason: !server?.host || !(server.token || server.username) ? 'no sonarqube.server host/token in secrets.json' : null,
    targets: server?.host ? [{
      label: 'SonarQube',
      baseUrl: server.host,
      path: '/api/authentication/validate',
      // validate answers HTTP 200 also for wrong credentials, the result is in the body
      check: (body) => {
        try { return JSON.parse(body).valid === true ? null : 'credentials rejected (valid: false)'; } catch { return 'unexpected response: ' + body.slice(0, 80); }
      },
      auths: [
        // mods/sonarqube.ts sends the token as basic auth username with empty password
        ...(server.token ? [{ name: 'basic (token:)', headers: { Authorization: 'Basic ' + Buffer.from(server.token + ':').toString('base64') } }] : []),
        ...basicAuth('basic (username/password)', server.username, server.password),
      ],
    }] : [],
  });
}
