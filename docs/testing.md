# Testing 🧪

[← README](../README.md)

A good unicorn checks every rainbow before the parade! Here's how we make sure everything still sparkles.

## Unit tests

```bash
npm test
```

- Runs Jest ([jest.config.ts](../jest.config.ts)) with `ts-jest` on every `*.test.ts` file under [test/](../test/) and [mods/chat/](../mods/chat/).
- Writes coverage (`lcov`, `json`) and a JUnit report (`junit.xml`) into `dist/reports/`.
- Runs `--silent`. To hear what's going on and run just one file:

  ```bash
  npx jest --config jest.config.ts test/jira.test.ts
  ```

Most test files have two parts:

1. **Unit tests** with mocked `fetch` and client libraries. They never leave the meadow (no network).
2. **Connection tests** that knock on the doors of the real services, using your local `config.json` and `secrets.json`. If a module has no credentials, they skip themselves quietly.

Want only the quick unit tests without any network?

```bash
SKIP_CONNECTION_TESTS=1 npm test             # bash
$env:SKIP_CONNECTION_TESTS=1; npm test       # PowerShell
```

## The module harness: a pretend MCP playground 🎠

[test/helpers/moduleHarness.ts](../test/helpers/moduleHarness.ts) lets you test a module exactly the way a real MCP client would use it:

- `createFakeMcp()` collects everything a module registers in `tools`, `resources` and `prompts`. A test calls the handlers directly, including the error handling from `abstract.ts`.
- `createTestConfig(overrides)` builds a `config` with a temporary `pwd`, jest-mocked loggers, and a `proxy` whose `fetch`/`fetchFor` return a shared `fetchMock`.
- `callTool(mcp, name, args)` / `callToolJson(…)` call a tool and return the text (or parsed JSON) the client would receive.
- `jsonResponse(body, status)` / `textResponse(…)` build pretend `Response` objects; `fetchedUrl(fetchMock, n)` tells you the URL of the n-th fetch call.

A typical test (from [test/weather.test.ts](../test/weather.test.ts)):

```ts
const { config, fetchMock } = createTestConfig({ secrets: { openweathermap: { apiKey: 'test-key' } } });
const mcp = createFakeMcp();
await mcpWeather.register(config, mcp, undefined);

fetchMock.mockResolvedValue(jsonResponse({ weather: 'sunny' }));
expect(await callToolJson(mcp, 'weathercoordinates', { lat: 52.52, lon: 13.405 })).toEqual({ weather: 'sunny' });
expect(fetchedUrl(fetchMock).searchParams.get('appid')).toBe('test-key');
```

## Connection tests

[test/helpers/connectionProbe.ts](../test/helpers/connectionProbe.ts) provides `defineConnectionSuite`. It tries every target on every route (direct and, if configured, via proxy) with every auth variant, all at once. The suite only fails if the route the module is *configured* to use has no working combination. If the other route works, it kindly suggests the matching `useProxy` setting. Moved API base URLs (redirects) are reported, so you'll notice when a server has packed its bags.

[test/connectiontest.ts](../test/connectiontest.ts) is an older standalone script for the same purpose. Sadly it uses `config.info` and `config.proxy` without ever setting them up, so it does not run as it is. Use the connection suites in `npm test` instead.

## Testing against a running server

1. `npm run server`
2. Use any MCP client against `http://localhost:3000/mcp`, e.g. the MCP Inspector:

   ```bash
   npx @modelcontextprotocol/inspector
   ```

3. Read along in `mcp.log`: every call and its arguments are written there.
