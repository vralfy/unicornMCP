import { defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpGoogle } from "../mods/google";
import { callTool, createFakeMcp, createTestConfig, fetchedUrl, textResponse } from "./helpers/moduleHarness";

describe("mcpGoogle", () => {
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig());
    mcp = createFakeMcp();
    await mcpGoogle.register(config, mcp, undefined);
  });

  it("registers the search tool", () => {
    expect(Object.keys(mcp.tools)).toEqual(['googlesearch']);
  });

  it("returns the result page HTML and encodes the query", async () => {
    fetchMock.mockResolvedValue(textResponse('<html>results</html>'));
    expect(await callTool(mcp, 'googlesearch', { query: 'unicorn & rainbow' })).toBe('<html>results</html>');
    const url = fetchedUrl(fetchMock);
    expect(url.origin + url.pathname).toBe('https://google.com/search');
    expect(url.searchParams.get('q')).toBe('unicorn & rainbow');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('google');
  });

  it("returns network errors as tool text", async () => {
    fetchMock.mockRejectedValue(new Error('fetch failed'));
    expect(await callTool(mcp, 'googlesearch', { query: 'x' })).toBe('fetch failed');
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/google.ts 🦄
  const config = loadTestConfig();

  defineConnectionSuite({
    title: "Google connection",
    module: 'google',
    config,
    targets: [{ label: 'Google search', baseUrl: 'https://google.com/search?q=unicorn' }],
  });
}
