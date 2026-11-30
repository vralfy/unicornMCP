import { defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import * as fs from "fs";
import * as path from "path";
import { mcpLeitstellenspiel } from "../mods/leitstellenspiel";
import { callTool, createFakeMcp, createTestConfig, textResponse } from "./helpers/moduleHarness";

describe("mcpLeitstellenspiel", () => {
  let mcp: ReturnType<typeof createFakeMcp>;
  let config: any;
  let fetchMock: jest.Mock;
  const page = '<html><head><title>x</title></head><body class="mission"><h1>Brennender PKW</h1></body></html>';

  beforeEach(async () => {
    ({ config, fetchMock } = createTestConfig());
    mcp = createFakeMcp();
    await mcpLeitstellenspiel.register(config, mcp, undefined);
  });

  afterEach(() => fs.rmSync(config.pwd, { recursive: true, force: true }));

  it("registers the mission tool and the scene prompt", () => {
    expect(Object.keys(mcp.tools)).toEqual(['leitstellenspielmission']);
    expect(Object.keys(mcp.prompts)).toEqual(['Leitstellenspiel_create_scene']);
  });

  it("loads a mission through the proxy route and returns the body", async () => {
    fetchMock.mockResolvedValue(textResponse(page));
    const text = await callTool(mcp, 'leitstellenspielmission', { missionId: '42' });
    expect(text).toBe('<body class="mission"><h1>Brennender PKW</h1>');
    expect(fetchMock).toHaveBeenCalledWith('https://www.leitstellenspiel.de/einsaetze/42');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('leitstellenspiel');
  });

  it("caches a mission in tmp/missions", async () => {
    fetchMock.mockResolvedValue(textResponse(page));
    await callTool(mcp, 'leitstellenspielmission', { missionId: '42' });
    await callTool(mcp, 'leitstellenspielmission', { missionId: '42' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fs.existsSync(path.join(config.pwd, 'tmp/missions/42.html'))).toBe(true);
  });

  it("does not cache error pages", async () => {
    fetchMock.mockResolvedValueOnce(textResponse('down', 503)).mockResolvedValueOnce(textResponse(page));
    expect(await callTool(mcp, 'leitstellenspielmission', { missionId: '42' })).toBe('Loading mission 42 failed: HTTP 503');
    expect(fs.existsSync(path.join(config.pwd, 'tmp/missions/42.html'))).toBe(false);
    expect(await callTool(mcp, 'leitstellenspielmission', { missionId: '42' })).toContain('Brennender PKW');
  });

  it.each(['../../evil', '42/../43', '', 'a b'])("rejects the mission id %j", async (missionId) => {
    expect(await callTool(mcp, 'leitstellenspielmission', { missionId })).toContain('Invalid mission id');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("builds the scene prompt with the mission id", () => {
    const result = mcp.prompts['Leitstellenspiel_create_scene'].handler({ txt: '42' });
    const text = result.messages[0].content.text;
    expect(text).toContain('Create a scene entry from scene description');
    expect(text).toContain('Loeschfahrzeug = LF');
    expect(text.endsWith('Mission ID: 42')).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/leitstellenspiel.ts 🦄
  const config = loadTestConfig();

  defineConnectionSuite({
    title: "Leitstellenspiel connection",
    module: 'leitstellenspiel',
    config,
    targets: [{ label: 'leitstellenspiel.de', baseUrl: 'https://www.leitstellenspiel.de/' }],
  });
}
