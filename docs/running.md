# Running the server 🌈

[← README](../README.md)

My dear blue friend, our server can travel in two ways: quietly through the little garden path called **stdio**, or galloping along the big shiny **Rainbow Road** (HTTP). Both load the same modules and offer the same tools. Pick whichever path makes your heart sparkle!

| | stdio | HTTP ("Rainbow Road") |
| --- | --- | --- |
| Start | `npm run cli` | `npm run server` |
| Who starts it | the MCP client, one process per client | you, once |
| Endpoint | stdin/stdout | `POST http://localhost:3000/mcp` |
| Name prefix | `config.prefix` | `rb` + `config.prefix` |
| Push notifications (chat) | yes | no |
| Waiting `inbox` calls (chat) | yes | no, `waitSeconds` is forced to 0 |
| Chat web UI at `/chat` | no | yes |

## The garden path: stdio

```bash
npm run cli
# = node --experimental-strip-types mcp.ts
```

Here the MCP client opens the gate itself and whispers JSON-RPC through stdin/stdout. Every client gets its very own process, so they don't share anything in memory.

Very important, please listen closely: stdout belongs to the protocol and nobody else! That's why all our chatter goes to stderr and into `mcp.log`. A single stray `console.log` and the client gets as confused as a pegasus in a traffic jam. 🦄

## The Rainbow Road: HTTP

```bash
npm run server
# = node --experimental-strip-types mcp.ts --rainbowroad
```

- Express listens on `config.port` (default `3000`) and serves MCP on `config.path` (default `/mcp`).
- The transport is **stateless** Streamable HTTP. Only `POST` is welcome; `GET` (SSE) and `DELETE` get a polite `405`.
- Every tool, resource and prompt name gets an extra `rb` prefix. So a client can visit the garden path and the Rainbow Road at the same time without mixing anyone up.
- Other modules can build their own little paths too: the [chat module](modules/chat.md) serves its web UI under `/chat`.

> **A little cloud on the road:** every request connects a new transport to the *same* `McpServer`. If several requests arrive at exactly the same moment, one of them may trip with `Already connected to a transport`. For a single client this rarely happens. See question 5 in [mods/chat/README.md](../mods/chat/README.md#offene-fragen).

## Magic words (command line flags)

With npm, put the flags after `--`, e.g. `npm run cli -- -c /path/config.json`.

| Flag | Meaning | Default |
| --- | --- | --- |
| `-c <file>` / `--config=<file>` | Config file | `<cwd>/config.json` |
| `-s <file>` / `--secrets=<file>` | Secrets file | `<cwd>/secrets.json` |
| `-p <prefix>` / `--serviceprefix=<prefix>` | Prefix for all tool/resource/prompt names (underscores are removed) | `config.prefix` or empty |
| `--rainbowroad` | HTTP mode instead of stdio | off |

All paths start from the **current working directory**. That's why the client entries below start npm with `--prefix=<checkout>`: then npm runs inside the checkout, and relative paths like `tmp/chat` land exactly where they belong.

## Connecting clients

### Claude Code

The easiest way, as easy as eating a cotton candy cloud: this registers the stdio server with the absolute path of your checkout.

```bash
npm run mcp:add                      # scope "user", name "unicorn" (all projects)
npm run mcp:add -- project           # scope "project" (.mcp.json of the current project)
npm run mcp:add -- user unicorn2     # custom server name
npm run mcp:add -- --dry-run         # only print the claude command
```

It runs `claude mcp add` with `NODE_TLS_REJECT_UNAUTHORIZED=0` and `NO_PROXY=localhost,127.0.0.1`.

Prefer to do it by hoof? Copy an entry from [.claude.json](../.claude.json) into `~/.claude.json` or a project's `.mcp.json` and replace the path. Use `unicorn` on Windows, `unicorn-unix` on Linux/macOS, and `rainbowroad` for a running HTTP server:

```json
{
  "mcpServers": {
    "unicorn": {
      "type": "stdio",
      "command": "cmd",
      "args": ["/c", "npm", "run", "cli", "--prefix=C:/path/to/unicornMCP"],
      "env": { "NODE_TLS_REJECT_UNAUTHORIZED": "0", "NO_PROXY": "localhost,127.0.0.1" }
    },
    "rainbowroad": { "type": "http", "url": "http://localhost:3000/mcp" }
  }
}
```

Tools then appear as `mcp__unicorn__<toolname>`, e.g. `mcp__unicorn__jiraticket`.

### VS Code

[.vscode/mcp.json](../.vscode/mcp.json) already knows `mcpcli` (stdio, using `${workspaceFolder}`) and `rainbowroad` (HTTP). Open the folder in VS Code and start the servers from the MCP view.

> **Sparkle's tip 🦋:** VS Code also reads a project's `.mcp.json`. If both files define a server with the same name, you suddenly have two twin unicorns and nobody knows which one answers. Give them different names.

### Paperclip

Paperclip only runs stdio commands from approved templates, and the template carries the tool list. A little helper script prepares both for you:

```bash
npm run paperclip:install                       # onboard Paperclip (npx paperclipai onboard --yes)
npm run paperclip                               # start Paperclip
npm run paperclip:register                      # first company of http://127.0.0.1:3100
npm run paperclip:register -- <companyId>       # a specific company
npm run paperclip:register -- --dry-run         # only show what would be sent
PAPERCLIP_URL=http://host:3100 npm run paperclip:register
```

The script starts the server once, reads `tools/list`, stores it in a template `unicorn-<hash>` and points the connection *Unicorn MCP (stdio)* at it. **Run it again whenever tools change**, or the agents keep seeing yesterday's meadow. Old templates are disabled.

For agents in harnesses (Paperclip, bmad, …) also see the [chat module](modules/chat.md#use-with-harnesses).

## Logging: the unicorn diary 📔

- Every message goes to **stderr** (with a random sparkly emoji in front) and into **`mcp.log`** (pretty-printed JSON).
- `mcp.log` starts with a fresh, empty page on **every start**. Its location is set with `logfile`.
- On start the server writes down its whole configuration, but secrets are replaced by `---secret---`. A unicorn never tells!
