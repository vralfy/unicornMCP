# Troubleshooting 🩹

[← README](../README.md)

Oh no, my blue friend, is something not sparkling? Don't be sad, every unicorn trips over a rainbow now and then. Let's fix it together!

Always look into `mcp.log` first. It starts fresh on every start and records every module registration and every tool call.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Client shows no tools / "connection closed" in stdio mode | Something writes to stdout, or Node is too old | Never use `console.log` in modules. Check `node --version` ≥ 22.6. |
| `npm run cli` works in the terminal but not from the client | Wrong working directory, so config, secrets and `tmp/` are not found | Start with `npm run cli --prefix=<absolute checkout path>` or use `npm run mcp:add`. |
| `Module mcpJira registration rejected: No Jira server config found` | No credentials for that module | Add the section to `secrets.json` or put the module to sleep (`"disabled": true`). |
| A tool returns an error text instead of data | The call threw; the helper returns the message | Read the message and the matching entry in `mcp.log`. |
| Requests time out or `ECONNREFUSED` behind a corporate proxy | Proxy missing, or used for an internal host | Configure `proxy` in `secrets.json`; set `noProxy` or `<module>.useProxy`. See [proxy.md](proxy.md). |
| Confluence: `Confluence redirects … update confluence.server.baseUrl` | The instance moved, e.g. to Atlassian Cloud | Update `baseUrl`. |
| HTTP mode: sporadic `Already connected to a transport` | Parallel requests on the shared `McpServer` | Send requests one after another, or use stdio. See [running.md](running.md#the-rainbow-road-http). |
| Tool names start with `rb` | Server runs with `--rainbowroad` | That's on purpose, so stdio and HTTP servers can live side by side. |
| VS Code doesn't show a server's prompts or tools as expected | Two servers with the same name (e.g. from `.vscode/mcp.json` and `.mcp.json`), or a stale list | Give them different names, then *MCP: List Servers → Restart Server*. |
| Selenium `start` fails | Browser or WebDriver missing, or Selenium Manager cannot download the driver (proxy) | Install the browser, download the matching driver and set `selenium.driverPath`. See [Selenium module](modules/selenium.md#prerequisites). |
| No `mattpocockskill_*` tools | Submodule not checked out | `git submodule update --init --recursive` |
| Paperclip agents don't see new tools | The template stores the tool list | Run `npm run paperclip:register` again. |
| Chat push notifications don't arrive in Claude Code | Channels must be switched on explicitly | See [chat module](modules/chat.md#notifications). |

Still stuck? Take a deep breath, eat a cotton candy cloud, and read the log once more. Most riddles are solved there. And if it really is Lord Typescript's fault, we'll defeat him together! 💪🦄
