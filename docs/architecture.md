# Architecture 🏰

[← README](../README.md)

Come closer, my blue friend, and let me show you how our castle is built, stone by sparkly stone!

## How the server wakes up

Every morning [mcp.ts](../mcp.ts) does this, in exactly this order:

1. **Read the care plan:** built-in defaults + `config.json` ([mods/tools.ts](../mods/tools.ts)). `env` is copied into `process.env`.
2. **Name prefix:** with `--rainbowroad` the prefix becomes `rb` + prefix. Underscores are stripped away.
3. **Clear `mcp.log`**, then open the treasure chest (`secrets.json`) and merge its `mods`.
4. **Build the bridge:** undici agent/proxy, global fetch replacement and the `config.proxy` helpers (see [proxy.md](proxy.md)).
5. **Create** the `McpServer` and the Express app, and lay out the HTTP paths ([mods/express.ts](../mods/express.ts)).
6. **Wake the modules:** every entry in `config.mods` is imported and its `register(config, mcp, express)` is called. They all wake up in parallel. If one of them is grumpy and fails, we write it down and let it sleep; the others keep going.
7. **Open the gate:** Express listens on the port (`--rainbowroad`), otherwise a `StdioServerTransport` is connected.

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

## The `config` object: every module's backpack 🎒

Every module gets the very same `config` backpack. Besides the settings from the JSON files it carries:

| Field | Content |
| --- | --- |
| `secrets` | content of `secrets.json` |
| `prefix` | name prefix |
| `pwd` | working directory; base for relative paths |
| `args` | `process.argv` |
| `proxy` | fetch helpers, see [proxy.md](proxy.md) |
| `log(...)` | write to `mcp.log` only |
| `debug/info/success/warn/error(...)` | write to stderr **and** `mcp.log` |

Promise me one thing: never use `console.log` in a module! In stdio mode stdout is the protocol channel, and a stray line confuses the client terribly. That is exactly the kind of mischief Lord Typescript would love. 😤

## Naming

How do things get their names? Most modules use the helpers in [mods/abstract.ts](../mods/abstract.ts). They give names like this:

| Kind | Pattern | Example (`prefix = ""`) |
| --- | --- | --- |
| Tool | `prefix + plugin + item` (lower case) | `jirateambacklog` |
| Resource without arguments | `prefix + plugin + "://" + item` | `jira://teambacklog` |
| Resource with arguments (template) | `… + "/{arg1}/{arg2}"` | `jira://ticket/{ticketId}` |

On the Rainbow Road everything starts with `rb`, e.g. `rbjirateambacklog`. Clients usually add their own little hat on top, e.g. `mcp__unicorn__jirateambacklog` in Claude Code.

The unicorn, examples and leitstellenspiel modules talk to the SDK directly and keep their own spelling, e.g. `unicornListVehicles`.

The helpers also:

- turn whatever you return into text content (strings as they are, everything else as pretty JSON),
- catch exceptions and hand the error message back as text instead of crashing the call,
- write every call with its arguments into the diary.

## Writing a module

Time to build your very own stable! 🛠️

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

2. Wake it up in `secrets.json` (or add it to `defaultConfig.mods` in [mods/tools.ts](../mods/tools.ts) if every unicorn should have it):

   ```json
   "mods": [{ "file": "mods/hello.ts", "className": "mcpHello" }]
   ```

3. Write a test under `test/` with the harness in [test/helpers/moduleHarness.ts](../test/helpers/moduleHarness.ts), see [testing.md](testing.md).
4. Document it in `docs/modules/` and link it in the [module overview](modules/README.md) and the [README](../README.md).

Mister Fluffy's golden rules ✨

- Only register a **resource** for calls without side effects. Resource arguments always arrive as strings, so parse flags and numbers yourself.
- Use `config.proxy.fetchFor('<module>')` for HTTP, so the bridge rules apply.
- Throw errors with a helpful message (HTTP status, what was asked). The helper passes it on to the model, and a kind message helps everyone.
- Keep big answers small and tidy (look at Jira `TeamBacklog` or the GitLab job log limit).
- Module settings go under `config.<module>`, credentials under `config.secrets.<module>`.
