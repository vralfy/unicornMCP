import * as fs from "fs";
import * as os from "os";
import * as path from "path";

// Test harness for the MCP modules 🦄
// A fake MCP server collects the registered tools/resources/prompts, so tests call a tool exactly
// like an MCP client would (incl. the error handling in mods/abstract.ts). fetch is a jest mock.

export type FakeMcp = ReturnType<typeof createFakeMcp>;

export const createFakeMcp = () => {
  const tools: Record<string, { meta: any; handler: (args: any) => Promise<any> }> = {};
  const resources: Record<string, { uri: any; meta: any; handler: (uri: any, vars: any) => Promise<any> }> = {};
  const prompts: Record<string, { meta: any; handler: (args: any) => any }> = {};
  return {
    tools,
    resources,
    prompts,
    registerTool: (name: string, meta: any, handler: any) => { tools[name] = { meta, handler }; },
    registerResource: (name: string, uri: any, meta: any, handler: any) => { resources[name] = { uri, meta, handler }; },
    registerPrompt: (name: string, meta: any, handler: any) => { prompts[name] = { meta, handler }; },
  };
};

export const createTestConfig = (overrides: Record<string, any> = {}) => {
  const fetchMock = jest.fn();
  const config: any = {
    prefix: '',
    pwd: fs.mkdtempSync(path.join(os.tmpdir(), 'unicorn-test-')),
    log: jest.fn(),
    info: jest.fn(),
    debug: jest.fn(),
    error: jest.fn(),
    proxy: {
      fetch: fetchMock,
      fetchProxy: fetchMock,
      fetchFor: jest.fn(() => fetchMock),
      useProxyFor: jest.fn(() => false),
      uriFor: jest.fn(() => null),
    },
    secrets: {},
    ...overrides,
  };
  return { config, fetchMock };
};

export const jsonResponse = (body: any, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

export const textResponse = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers });

// Calls a registered tool and returns the text the MCP client would receive
export const callTool = async (mcp: FakeMcp, name: string, args: any = {}): Promise<string> => {
  const tool = mcp.tools[name];
  if (!tool) throw new Error(`Tool "${name}" not registered. Known tools: ${Object.keys(mcp.tools).join(', ')}`);
  const result = await tool.handler(args);
  return result.content[0].text;
};

export const callToolJson = async (mcp: FakeMcp, name: string, args: any = {}) => JSON.parse(await callTool(mcp, name, args));

// URL of the n-th fetch call
export const fetchedUrl = (fetchMock: jest.Mock, call = 0) => new URL(String(fetchMock.mock.calls[call][0]));
