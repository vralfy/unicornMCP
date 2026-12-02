# Testing

[← README](../README.md)

## Unit tests

```bash
npm test
```

- Runs Jest ([jest.config.ts](../jest.config.ts)) with `ts-jest` on every `*.test.ts` file under [test/](../test/) and [mods/chat/](../mods/chat/).
- Writes coverage (`lcov`, `json`) and a JUnit report (`junit.xml`) to `dist/reports/`.
- Runs with `--silent`. To see console output and run a single file:

  ```bash
  npx jest --config jest.config.ts test/jira.test.ts
  ```

Most test files contain two parts:

1. **Unit tests** with mocked `fetch` and client libraries. They make no network calls.
2. **Connection tests** that probe the real services with your local `config.json` and `secrets.json`. They are skipped automatically when the module's credentials are missing.

To run only the fast unit tests without network:

```bash
SKIP_CONNECTION_TESTS=1 npm test             # bash
$env:SKIP_CONNECTION_TESTS=1; npm test       # PowerShell
```

## Module harness

[test/helpers/moduleHarness.ts](../test/helpers/moduleHarness.ts) lets you test a module the way an MCP client would use it:

- `createFakeMcp()` collects everything a module registers in `tools`, `resources` and `prompts`. A test calls the handlers directly, including the error handling from `abstract.ts`.
- `createTestConfig(overrides)` builds a `config` with a temporary `pwd`, jest-mocked loggers, and a `proxy` whose `fetch`/`fetchFor` return a shared `fetchMock`.

- `callTool(mcp, name, args)` / `callToolJson(…)` call a tool and return the text (or parsed JSON) the client would receive.
- `jsonResponse(body, status)` / `textResponse(…)` build fake `Response` objects; `fetchedUrl(fetchMock, n)` returns the URL of the n-th fetch call.

Typical test (from [test/weather.test.ts](../test/weather.test.ts)):

```ts
const { config, fetchMock } = createTestConfig({ secrets: { openweathermap: { apiKey: 'test-key' } } });
const mcp = createFakeMcp();
await mcpWeather.register(config, mcp, undefined);

fetchMock.mockResolvedValue(jsonResponse({ weather: 'sunny' }));
expect(await callToolJson(mcp, 'weathercoordinates', { lat: 52.52, lon: 13.405 })).toEqual({ weather: 'sunny' });
expect(fetchedUrl(fetchMock).searchParams.get('appid')).toBe('test-key');
```

## Connection tests

[test/helpers/connectionProbe.ts](../test/helpers/connectionProbe.ts) provides `defineConnectionSuite`. It probes each target on every route (direct and, if configured, via proxy) with every auth variant in parallel. The suite fails only if the route the module is *configured* to use has no working combination. If the other route works, the failure message suggests the matching `useProxy` setting. Redirects of API base URLs are reported, so a moved server shows up clearly.

[test/connectiontest.ts](../test/connectiontest.ts) is an older standalone script for the same purpose. It currently uses `config.info` and `config.proxy` without setting them up, so it does not run as is. Use the connection suites in `npm test` instead.

## Manual testing against a running server

1. `npm run server`
2. Use any MCP client against `http://localhost:3000/mcp`, e.g. the MCP Inspector:

   ```bash
   npx @modelcontextprotocol/inspector
   ```

3. Watch `mcp.log` for every call and its arguments.
