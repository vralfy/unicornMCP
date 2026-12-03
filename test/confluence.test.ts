import { basicAuth, bearerAuth, defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpConfluence } from "../mods/confluence";
import { callTool, callToolJson, createFakeMcp, createTestConfig, fetchedUrl, jsonResponse, textResponse } from "./helpers/moduleHarness";

describe("mcpConfluence", () => {
  const baseUrl = 'https://site.atlassian.net/wiki';
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  const setup = async (server: Record<string, any> = {}) => {
    ({ config, fetchMock } = createTestConfig({
      secrets: { confluence: { server: { baseUrl: baseUrl + '/', username: 'me@example.com', password: 'api-token', ...server } } },
    }));
    mcp = createFakeMcp();
    await mcpConfluence.register(config, mcp, undefined);
  };

  beforeEach(() => setup());

  it("rejects without server config", async () => {
    const { config } = createTestConfig();
    await expect(mcpConfluence.register(config, createFakeMcp(), undefined)).rejects.toThrow('No Confluence server config found');
  });

  it("registers all tools and resources", () => {
    expect(Object.keys(mcp.tools).sort()).toEqual([
      'confluencepageattachments', 'confluencepagebytitle', 'confluencepagechildren', 'confluencepagecomments',
      'confluencepagecontent', 'confluencepagelabels', 'confluencesearch', 'confluencespace',
    ]);
    expect(Object.keys(mcp.resources)).toHaveLength(8);
  });

  describe("authentication", () => {
    it("uses basic auth with username/password", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ key: 'KOS' }));
      await callTool(mcp, 'confluencespace', { space: 'KOS' });
      const headers = fetchMock.mock.calls[0][1].headers;
      expect(headers.Authorization).toBe('Basic ' + Buffer.from('me@example.com:api-token').toString('base64'));
    });

    it("uses bearer auth when a token is configured", async () => {
      await setup({ token: 'pat-123' });
      fetchMock.mockResolvedValue(jsonResponse({ key: 'KOS' }));
      await callTool(mcp, 'confluencespace', { space: 'KOS' });
      expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer pat-123');
    });
  });

  describe("search", () => {
    it("turns plain terms into a text CQL query and maps the results", async () => {
      fetchMock.mockResolvedValue(jsonResponse({
        totalSize: 1,
        results: [{ id: '42', type: 'page', title: 'Release notes', space: { key: 'KOS' }, version: { when: '2026-11-26' }, _links: { webui: '/spaces/KOS/pages/42' } }],
      }));
      const result = await callToolJson(mcp, 'confluencesearch', { query: 'release "notes"' });

      const url = fetchedUrl(fetchMock);
      expect(url.origin + url.pathname).toBe(baseUrl + '/rest/api/content/search');
      expect(url.searchParams.get('cql')).toBe('text ~ "release \\"notes\\""');
      expect(url.searchParams.get('limit')).toBe('25');
      expect(result).toEqual({
        totalSize: 1,
        results: [{ id: '42', type: 'page', title: 'Release notes', space: 'KOS', lastModified: '2026-11-26', url: baseUrl + '/spaces/KOS/pages/42' }],
      });
    });

    it("passes real CQL through and restricts it to a space", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ size: 0, results: [] }));
      const result = await callToolJson(mcp, 'confluencesearch', { query: 'title ~ "Release" AND type = page', spaceKey: 'KOS', limit: 5 });
      const url = fetchedUrl(fetchMock);
      expect(url.searchParams.get('cql')).toBe('space = "KOS" AND (title ~ "Release" AND type = page)');
      expect(url.searchParams.get('limit')).toBe('5');
      expect(result.totalSize).toBe(0);
    });
  });

  it("returns page content with body, version and ancestors", async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      id: '7', title: 'Page', space: { key: 'KOS' },
      version: { number: 3, when: '2026-11-01', by: { displayName: 'Uni Corn' } },
      ancestors: [{ id: '1', title: 'Root', extra: 'dropped' }],
      body: { storage: { value: '<p>Hello</p>' } },
      _links: { webui: '/pages/7' },
    }));
    const page = await callToolJson(mcp, 'confluencepagecontent', { pageId: '7' });
    expect(fetchedUrl(fetchMock).pathname).toBe('/wiki/rest/api/content/7');
    expect(page).toEqual({
      id: '7', title: 'Page', space: 'KOS', version: 3, lastModified: '2026-11-01', lastModifiedBy: 'Uni Corn',
      ancestors: [{ id: '1', title: 'Root' }], url: baseUrl + '/pages/7', body: '<p>Hello</p>',
    });
  });

  it("url-encodes ids in the path", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [] }));
    await callTool(mcp, 'confluencepagelabels', { pageId: '7/../8' });
    expect(String(fetchMock.mock.calls[0][0])).toContain('/content/7%2F..%2F8/label');
  });

  it("maps labels, children, comments and attachments", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ results: [{ name: 'adr' }, { name: 'draft' }] }))
      .mockResolvedValueOnce(jsonResponse({ results: [{ id: '8', title: 'Child', _links: { webui: '/pages/8' } }] }))
      .mockResolvedValueOnce(jsonResponse({ results: [{ id: 'c1', version: { by: { displayName: 'Uni' }, when: 't' }, body: { storage: { value: 'Nice' } } }] }))
      .mockResolvedValueOnce(jsonResponse({ results: [{ id: 'a1', title: 'x.pdf', extensions: { mediaType: 'application/pdf', fileSize: 12 }, version: { when: 't' }, _links: { download: '/download/x.pdf' } }] }));

    expect(await callToolJson(mcp, 'confluencepagelabels', { pageId: '7' })).toEqual(['adr', 'draft']);
    expect(await callToolJson(mcp, 'confluencepagechildren', { pageId: '7' })).toEqual([{ id: '8', title: 'Child', url: baseUrl + '/pages/8' }]);
    expect(await callToolJson(mcp, 'confluencepagecomments', { pageId: '7' })).toEqual([{ id: 'c1', author: 'Uni', created: 't', body: 'Nice' }]);
    expect(await callToolJson(mcp, 'confluencepageattachments', { pageId: '7' })).toEqual([
      { id: 'a1', title: 'x.pdf', mediaType: 'application/pdf', fileSize: 12, lastModified: 't', download: baseUrl + '/download/x.pdf' },
    ]);
  });

  it("finds a page by title", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ results: [{ id: '9', title: 'Exact', version: { when: 't' }, _links: { webui: '/p/9' } }] }));
    const pages = await callToolJson(mcp, 'confluencepagebytitle', { spaceKey: 'KOS', title: 'Exact' });
    const url = fetchedUrl(fetchMock);
    expect(url.searchParams.get('spaceKey')).toBe('KOS');
    expect(url.searchParams.get('title')).toBe('Exact');
    expect(pages).toEqual([{ id: '9', title: 'Exact', lastModified: 't', url: baseUrl + '/p/9' }]);
  });

  describe("errors", () => {
    it("reports HTTP errors with status and body", async () => {
      fetchMock.mockResolvedValue(textResponse('{"message":"forbidden"}', 403));
      const text = await callTool(mcp, 'confluencespace', { space: 'KOS' });
      expect(text).toContain('HTTP 403');
      expect(text).toContain('forbidden');
    });

    it("reports a redirect as an outdated base URL", async () => {
      fetchMock.mockResolvedValue(textResponse('', 308, { location: 'https://new.atlassian.net/wiki' }));
      const text = await callTool(mcp, 'confluencespace', { space: 'KOS' });
      expect(text).toContain('-> https://new.atlassian.net/wiki');
      expect(text).toContain('update confluence.server.baseUrl');
    });

    it("includes the underlying network error code and route", async () => {
      fetchMock.mockRejectedValue(Object.assign(new TypeError('fetch failed'), { cause: { code: 'EACCES', message: 'connect EACCES 1.2.3.4:443' } }));
      const text = await callTool(mcp, 'confluencespace', { space: 'KOS' });
      expect(text).toContain('EACCES');
      expect(text).toContain('(direct)');
    });

    it("uses the proxy route when the routing says so", async () => {
      config.proxy.useProxyFor.mockReturnValue(true);
      const proxied = jest.fn().mockResolvedValue(jsonResponse({ key: 'KOS' }));
      config.proxy.fetchProxy = proxied;
      mcp = createFakeMcp();
      await mcpConfluence.register(config, mcp, undefined);
      await callTool(mcp, 'confluencespace', { space: 'KOS' });
      expect(config.proxy.useProxyFor).toHaveBeenCalledWith('confluence', baseUrl);
      expect(proxied).toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/confluence.ts - only runs with confluence.server credentials in secrets.json 🦄
  const config = loadTestConfig();
  const server = config.secrets?.confluence?.server;

  defineConnectionSuite({
    title: "Confluence connection",
    module: 'confluence',
    config,
    skipReason: !server?.baseUrl || !(server.token || (server.username && server.password)) ? 'no confluence.server credentials in secrets.json' : null,
    targets: server?.baseUrl ? [{
      label: 'Confluence',
      baseUrl: server.baseUrl,
      path: '/rest/api/space?limit=1',
      auths: [
        // Cloud: e-mail + API token, Data Center: username + password
        ...basicAuth('basic (username/password)', server.username, server.password),
        ...bearerAuth('bearer (token)', server.token),
        // Data Center personal access tokens are often stored as "password"
        ...(!server.token ? bearerAuth('bearer (password as PAT)', server.password) : []),
      ],
    }] : [],
  });
}
