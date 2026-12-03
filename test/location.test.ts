import { defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpLocation } from "../mods/location";
import { callTool, callToolJson, createFakeMcp, createTestConfig, jsonResponse } from "./helpers/moduleHarness";

describe("mcpLocation", () => {
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig());
    mcp = createFakeMcp();
    await mcpLocation.register(config, mcp, undefined);
  });

  it("registers the tool and a fixed-URI resource", () => {
    expect(Object.keys(mcp.tools)).toEqual(['locationgeolocation']);
    expect(mcp.resources['locationgeolocationresource'].uri).toBe('location://geolocation');
  });

  it("returns the geolocation from ip-api.com through the location proxy route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ city: 'Frankfurt', country: 'Germany' }));
    expect(await callToolJson(mcp, 'locationgeolocation')).toEqual({ city: 'Frankfurt', country: 'Germany' });
    expect(fetchMock).toHaveBeenCalledWith('http://ip-api.com/json/');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('location');
  });

  it("returns the error message on network failures", async () => {
    fetchMock.mockRejectedValue(new Error('fetch failed'));
    expect(await callTool(mcp, 'locationgeolocation')).toBe('fetch failed');
  });

  it("serves the same data as resource", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ city: 'Frankfurt' }));
    const result = await mcp.resources['locationgeolocationresource'].handler(new URL('location://geolocation'), {});
    expect(JSON.parse(result.contents[0].text)).toEqual({ city: 'Frankfurt' });
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/location.ts 🦄
  const config = loadTestConfig();

  defineConnectionSuite({
    title: "Location connection",
    module: 'location',
    config,
    targets: [{ label: 'ip-api.com', baseUrl: 'http://ip-api.com/json/' }],
  });
}
