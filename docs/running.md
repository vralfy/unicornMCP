# Running the server

[← README](../README.md)

UnicornMCP has two transports. Both load the same modules and expose the same tools.

| | stdio | HTTP ("Rainbow Road") |
| --- | --- | --- |
| Start | `npm run cli` | `npm run server` |
| Who starts it | the MCP client, one process per client | you, once |
| Endpoint | stdin/stdout | `POST http://localhost:3000/mcp` |
| Name prefix | `config.prefix` | `rb` + `config.prefix` |
| Push notifications (chat) | yes | no |
| Waiting `inbox` calls (chat) | yes | no, `waitSeconds` is forced to 0 |
| Chat web UI at `/chat` | no | yes |

## stdio mode

```bash
npm run cli
# = node --experimental-strip-types mcp.ts
```

The MCP client starts the process and talks JSON-RPC over stdin/stdout. Every client gets its own process, so in-memory state is not shared between clients. stdout belongs to the protocol: all log output goes to stderr and to `mcp.log`.

## HTTP mode ("Rainbow Road")

```bash
npm run server
# = node --experimental-strip-types mcp.ts --rainbowroad
```

- Express listens on `config.port` (default `3000`) and serves MCP on `config.path` (default `/mcp`).
- The transport is **stateless** Streamable HTTP. Only `POST` is supported; `GET` (SSE) and `DELETE` answer with `405`.
- Tool, resource and prompt names get an extra `rb` prefix, so a client can use the stdio and the HTTP server side by side without name clashes.
- Other modules can add their own routes; the [chat module](modules/chat.md) serves its web UI under `/chat`.

> **Known limitation:** every request connects a new transport to the *same* `McpServer` instance. Truly parallel requests can therefore fail with `Already connected to a transport`. For a single client this is rarely a problem. See question 5 in [mods/chat/README.md](../mods/chat/README.md#offene-fragen).

## Command line flags

Pass flags after `--` when using npm, e.g. `npm run cli -- -c /path/config.json`.

| Flag | Meaning | Default |
| --- | --- | --- |
| `-c <file>` / `--config=<file>` | Config file | `<cwd>/config.json` |
| `-s <file>` / `--secrets=<file>` | Secrets file | `<cwd>/secrets.json` |
| `-p <prefix>` / `--serviceprefix=<prefix>` | Prefix for all tool/resource/prompt names (underscores are removed) | `config.prefix` or empty |
| `--rainbowroad` | HTTP mode instead of stdio | off |

Paths default to the **current working directory**. That is why the client entries below start npm with `--prefix=<checkout>`: npm then runs in the checkout, and relative paths like `tmp/chat` resolve there.

## Connecting clients

### Claude Code

The easiest way registers the stdio server with the absolute path of this checkout:

```bash
npm run mcp:add                      # scope "user", name "unicorn" (all projects)
npm run mcp:add -- project           # scope "project" (.mcp.json of the current project)
npm run mcp:add -- user unicorn2     # custom server name
npm run mcp:add -- --dry-run         # only print the claude command
```

It runs `claude mcp add` with `NODE_TLS_REJECT_UNAUTHORIZED=0` and `NO_PROXY=localhost,127.0.0.1`.

Manual alternative: copy an entry from [.claude.json](../.claude.json) into `~/.claude.json` or a project's `.mcp.json` and replace the path. Use `unicorn` on Windows, `unicorn-unix` on Linux/macOS, and `rainbowroad` for a running HTTP server:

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

[.vscode/mcp.json](../.vscode/mcp.json) already defines `mcpcli` (stdio, using `${workspaceFolder}`) and `rainbowroad` (HTTP). Open the folder in VS Code and start the servers from the MCP view.

### Paperclip

Paperclip only runs stdio commands from approved templates, and the template carries the tool list. A helper script creates both:

```bash
npm run paperclip:install                       # onboard Paperclip (npx paperclipai onboard --yes)
npm run paperclip                               # start Paperclip
npm run paperclip:register                      # first company of http://127.0.0.1:3100
npm run paperclip:register -- <companyId>       # a specific company
npm run paperclip:register -- --dry-run         # only show what would be sent
PAPERCLIP_URL=http://host:3100 npm run paperclip:register
```

The script starts the server once, reads `tools/list`, stores it in a template `unicorn-<hash>` and points the connection *Unicorn MCP (stdio)* at it. **Run it again whenever tools change.** Old templates are disabled.

For agents in harnesses (Paperclip, bmad, …) also see the [chat module](modules/chat.md#use-with-harnesses).

## Logging

- Every message goes to **stderr** (with a random unicorn emoji prefix) and to **`mcp.log`** (pretty-printed JSON).
- `mcp.log` is **cleared on every start**. Its location is configurable with `logfile`.
- On start the server logs its effective configuration with secrets replaced by `---secret---`.
