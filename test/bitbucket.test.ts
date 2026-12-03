import { basicAuth, bearerAuth, defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { callTool, callToolJson, createFakeMcp, createTestConfig } from "./helpers/moduleHarness";

// The bitbucket library is mocked: the tests check the client options and which API methods the tools call
const client = {
  workspaces: { getWorkspaces: jest.fn() },
  projects: { getProject: jest.fn() },
  repositories: { listBranches: jest.fn() },
};
const BitbucketMock = jest.fn().mockImplementation(() => client);
// Regular function (not an arrow), so the module can call it with "new"
jest.mock("bitbucket", () => ({ __esModule: true, default: { Bitbucket: function (...args: any[]) { return BitbucketMock(...args); } } }));

import { mcpBitbucket } from "../mods/bitbucket";

describe("mcpBitbucket", () => {
  const server = { baseUrl: 'https://api.bitbucket.org/2.0', auth: { username: 'uni', password: 'app-pw' } };

  const setup = async (overrides: Record<string, any> = {}) => {
    BitbucketMock.mockClear();
    Object.values(client).forEach(section => Object.values(section).forEach((fn: jest.Mock) => fn.mockReset()));
    const { config, fetchMock } = createTestConfig({ secrets: { bitbucket: { server } }, ...overrides });
    const mcp = createFakeMcp();
    await mcpBitbucket.register(config, mcp, undefined);
    return { config, fetchMock, mcp };
  };

  it("rejects without server config", async () => {
    const { config } = createTestConfig();
    await expect(mcpBitbucket.register(config, createFakeMcp(), undefined)).rejects.toThrow('No Bitbucket server config found');
  });

  it("creates the client with the server config, a timeout and the module fetch", async () => {
    const { config, fetchMock } = await setup();
    const options = BitbucketMock.mock.calls[0][0];
    expect(options).toEqual(expect.objectContaining({ ...server }));
    expect(options.request.timeout).toBe(20);
    expect(options.request.fetch).toBe(fetchMock);
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('bitbucket');
  });

  describe("without a default workspace", () => {
    it("offers the workspaces tool and takes the workspace as argument", async () => {
      const { mcp } = await setup();
      expect(Object.keys(mcp.tools).sort()).toEqual(['bitbucketbranches', 'bitbucketproject', 'bitbucketworkspaces']);
      client.repositories.listBranches.mockResolvedValue({ data: { values: [{ name: 'main' }] } });
      expect(await callToolJson(mcp, 'bitbucketbranches', { workspace: 'team', repo_slug: 'unicorn' }))
        .toEqual({ data: { values: [{ name: 'main' }] } });
      expect(client.repositories.listBranches).toHaveBeenCalledWith({ workspace: 'team', repo_slug: 'unicorn' });
    });
  });

  describe("with a default workspace in config.json", () => {
    it("hides the workspaces tool and fills in the workspace", async () => {
      const { mcp } = await setup({ bitbucket: { workspace: 'team' } });
      expect(Object.keys(mcp.tools).sort()).toEqual(['bitbucketbranches', 'bitbucketproject']);
      client.projects.getProject.mockResolvedValue({ data: { key: 'UNI' } });
      await callTool(mcp, 'bitbucketproject', { project_key: 'UNI' });
      expect(client.projects.getProject).toHaveBeenCalledWith({ project_key: 'UNI', workspace: 'team' });
    });
  });

  it("returns API errors as tool text", async () => {
    const { mcp } = await setup();
    client.projects.getProject.mockRejectedValue(new Error('Unauthorized'));
    expect(await callTool(mcp, 'bitbucketproject', { workspace: 'team', project_key: 'UNI' })).toBe('Unauthorized');
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/bitbucket.ts - only runs with bitbucket.server credentials in secrets.json 🦄
  // The bitbucket library talks to the Bitbucket Cloud API 2.0 (default base URL https://api.bitbucket.org/2.0).
  const config = loadTestConfig();
  const server = config.secrets?.bitbucket?.server;
  const auth = server?.auth ?? {};

  defineConnectionSuite({
    title: "Bitbucket connection",
    module: 'bitbucket',
    config,
    skipReason: !server || !(auth.token || (auth.username && auth.password)) ? 'no bitbucket.server credentials in secrets.json' : null,
    targets: server ? [{
      label: 'Bitbucket',
      baseUrl: server.baseUrl ?? 'https://api.bitbucket.org/2.0',
      path: '/user',
      auths: [
        ...basicAuth('basic (username/password)', auth.username, auth.password),
        ...bearerAuth('bearer (token)', auth.token),
      ],
    }] : [],
  });
}
