# Architecture

[← README](../README.md)

## Start-up sequence

[mcp.ts](../mcp.ts) does the following, in order:

1. **Load configuration:** built-in defaults + `config.json` ([mods/tools.ts](../mods/tools.ts)). `env` is copied to `process.env`.
2. **Name prefix:** with `--rainbowroad` the prefix becomes `rb` + prefix. Underscores are stripped.
3. **Clear `mcp.log`**, then load `secrets.json` and merge its `mods`.
4. **HTTP stack:** undici agent/proxy, global fetch replacement and the `config.proxy` helpers (see [proxy.md](proxy.md)).
5. **Create** the `McpServer` and the Express app, and register the HTTP routes ([mods/express.ts](../mods/express.ts)).
6. **Load modules:** every entry in `config.mods` is imported dynamically and its `register(config, mcp, express)` is called. Modules load in parallel; a failing module is logged and skipped.
7. **Connect the transport:** Express listens on the port (`--rainbowroad`), otherwise a `StdioServerTransport` is connected.

```text
            config.json + secrets.json
                       │
                       ▼
 mcp.ts ── config ──► tools.loadModules ──► mods/*.ts  register(config, mcp, express)
   │                                           │
   │                                           ├─ mcp.registerTool / registerResource / registerPrompt
   │                                           └─ express.get/post (optional, HTTP mode only)
   ▼
 stdio transport  ──or──  Express  POST /mcp  (stateless Streamable HTTP)
```

## The `config` object

Every module gets the same `config` object. Besides the settings from the JSON files it carries:

| Field | Content |
| --- | --- |
| `secrets` | content of `secrets.json` |
| `prefix` | name prefix |
| `pwd` | working directory; base for relative paths |
| `args` | `process.argv` |
| `proxy` | fetch helpers, see [proxy.md](proxy.md) |
| `log(...)` | write to `mcp.log` only |
| `debug/info/success/warn/error(...)` | write to stderr **and** `mcp.log` |

Never use `console.log` in a module. In stdio mode stdout is the protocol channel, and stray output breaks the client.

## Naming

Most modules use the helpers in [mods/abstract.ts](../mods/abstract.ts). They derive names like this:

| Kind | Pattern | Example (`prefix = ""`) |
| --- | --- | --- |
| Tool | `prefix + plugin + item` (lower case) | `jirateambacklog` |
| Resource without arguments | `prefix + plugin + "://" + item` | `jira://teambacklog` |
| Resource with arguments (template) | `… + "/{arg1}/{arg2}"` | `jira://ticket/{ticketId}` |

In HTTP mode everything starts with `rb`, e.g. `rbjirateambacklog`. Clients usually add their own namespace on top, e.g. `mcp__unicorn__jirateambacklog` in Claude Code.

The unicorn, examples and leitstellenspiel modules call the SDK directly and keep their own casing, e.g. `unicornListVehicles`.

The helpers also:

- turn return values into text content (strings as-is, everything else as pretty JSON),
- catch exceptions and return the error message as text instead of failing the call,
- log every call with its arguments.

## Writing a module

1. Create `mods/<name>.ts`:

   ```ts
   import z from "zod";
   import { registerMCPResource, registerMCPTool } from "./abstract.ts";

   export const mcpHello = {
     register: (config, mcp, express) => new Promise((resolve, reject) => {
       try {
         const pluginName = 'Hello';
         // Refuse to register when required settings are missing
         // if (!config.secrets?.hello?.apiKey) { reject(new Error("No Hello config found")); return; }

         const callbacks = {};
         callbacks['greet'] = async (args) => {
           const response = await config.proxy.fetchFor('hello')('https://example.com/?name=' + encodeURIComponent(args.name));
           if (!response.ok) throw new Error(`HTTP ${response.status}`);
           return { greeting: `Hello ${args.name}!`, status: response.status };
         };

         [
           { name: 'greet', description: 'Greets someone', args: { name: z.string().describe('Who to greet') } },
         ].forEach(item => {
           registerMCPResource(config, mcp, callbacks, pluginName, item); // hello://greet/{name}
           registerMCPTool(config, mcp, callbacks, pluginName, item);     // hellogreet
         });

         resolve(null);
       } catch (error) {
         reject(error);
       }
     })
   };
   ```

2. Enable it in `secrets.json` (or add it to `defaultConfig.mods` in [mods/tools.ts](../mods/tools.ts) if it should be on for everyone):

   ```json
   "mods": [{ "file": "mods/hello.ts", "className": "mcpHello" }]
   ```

3. Add a test under `test/` using the harness in [test/helpers/moduleHarness.ts](../test/helpers/moduleHarness.ts), see [testing.md](testing.md).
4. Document it in `docs/modules/` and link it in the [module overview](modules/README.md) and the [README](../README.md).

Guidelines:

- Only register a **resource** for side-effect-free calls. Resource arguments arrive as strings, so parse flags and numbers yourself.
- Use `config.proxy.fetchFor('<module>')` for HTTP so proxy rules apply.
- Throw errors with a useful message (HTTP status, what was requested); the helper hands it to the model.
- Keep large outputs compact (see Jira `TeamBacklog` or the GitLab job log limit).
- Module-specific settings go under `config.<module>`, credentials under `config.secrets.<module>`.
