import { defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpWeather } from "../mods/weather";
import { callTool, callToolJson, createFakeMcp, createTestConfig, fetchedUrl, jsonResponse } from "./helpers/moduleHarness";

describe("mcpWeather", () => {
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig({ secrets: { openweathermap: { apiKey: 'test-key' } } }));
    mcp = createFakeMcp();
    await mcpWeather.register(config, mcp, undefined);
  });

  it("does not send any request on registration", () => {
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects without API key", async () => {
    const { config } = createTestConfig({ secrets: { openweathermap: {} } });
    const mcp = createFakeMcp();
    await expect(mcpWeather.register(config, mcp, undefined)).rejects.toThrow('No API key found for OpenWeatherMap');
    expect(Object.keys(mcp.tools)).toHaveLength(0);
  });

  it("registers the tools", () => {
    expect(Object.keys(mcp.tools).sort()).toEqual(['weathercity', 'weathercoordinates']);
    expect(Object.keys(mcp.resources)).toHaveLength(2);
  });

  it("fetches the weather by coordinates through the weather proxy route", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ weather: 'sunny' }));
    expect(await callToolJson(mcp, 'weathercoordinates', { lat: 52.52, lon: 13.405 })).toEqual({ weather: 'sunny' });
    const url = fetchedUrl(fetchMock);
    expect(url.origin + url.pathname).toBe('https://api.openweathermap.org/data/2.5/weather');
    expect(url.searchParams.get('lat')).toBe('52.52');
    expect(url.searchParams.get('lon')).toBe('13.405');
    expect(url.searchParams.get('appid')).toBe('test-key');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('weather');
  });

  it("fetches the weather by city and encodes the name", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ weather: 'rainbow' }));
    expect(await callToolJson(mcp, 'weathercity', { city: 'Frankfurt & Main' })).toEqual({ weather: 'rainbow' });
    const url = fetchedUrl(fetchMock);
    expect(url.searchParams.get('q')).toBe('Frankfurt & Main');
    expect(url.searchParams.get('appid')).toBe('test-key');
  });

  it("returns network errors as tool text", async () => {
    fetchMock.mockRejectedValue(new Error('fetch failed'));
    expect(await callTool(mcp, 'weathercity', { city: 'Berlin' })).toBe('fetch failed');
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/weather.ts - only runs with openweathermap.apiKey in secrets.json 🦄
  const config = loadTestConfig();
  const apiKey = config.secrets?.openweathermap?.apiKey;

  defineConnectionSuite({
    title: "Weather connection",
    module: 'weather',
    config,
    skipReason: !apiKey ? 'no openweathermap.apiKey in secrets.json' : null,
    targets: apiKey ? [{
      label: 'OpenWeatherMap',
      baseUrl: `https://api.openweathermap.org/data/2.5/weather?q=London&appid=${encodeURIComponent(apiKey)}`,
    }] : [],
  });
}
