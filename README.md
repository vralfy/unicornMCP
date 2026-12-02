# UnicornMCP 🦄✨

UnicornMCP is a modular [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server written in TypeScript. It started as a playful demo that dispatches unicorn vehicles in a rainbow city. It has since grown into a toolbox that connects AI assistants such as Claude Code, VS Code Copilot or Paperclip agents to everyday developer services:

- **Atlassian & Git:** Jira, Confluence, GitLab, Bitbucket
- **Web & data:** Google search, RSS feeds, weather, IP geolocation, browser automation with Selenium
- **Agent collaboration:** a local, file-based chat so agents can talk to each other
- **Skills & prompts:** Matt Pocock's engineering skills, unicorn prompts, Leitstellenspiel helpers

Every feature lives in its own module under [mods/](mods/). Modules can be switched on, off or added through configuration, without touching the core.

## Quick start

```bash
git clone --recurse-submodules <repo-url> unicornMCP
cd unicornMCP
npm install

cp example.config.json config.json      # optional, non-secret settings
cp example.secrets.json secrets.json    # optional, credentials (git-ignored)

npm run cli       # stdio mode, started by your MCP client
npm run server    # HTTP mode ("Rainbow Road") on http://localhost:3000/mcp

npm run mcp:add   # register the stdio server in Claude Code (user scope)
```

Requires Node.js 22.6 or newer, because the TypeScript sources run directly via `--experimental-strip-types`. There is no build step.

## Documentation

| Topic | Document |
| --- | --- |
| Install, prerequisites, submodules | [docs/installation.md](docs/installation.md) |
| Running modes (stdio vs. HTTP), CLI flags, client setup (Claude Code, VS Code, Paperclip) | [docs/running.md](docs/running.md) |
| `config.json` and `secrets.json` reference | [docs/configuration.md](docs/configuration.md) |
| Proxy setup and per-module routing | [docs/proxy.md](docs/proxy.md) |
| Architecture, naming of tools/resources, writing your own module | [docs/architecture.md](docs/architecture.md) |
| Tests and connection checks | [docs/testing.md](docs/testing.md) |
| Troubleshooting | [docs/troubleshooting.md](docs/troubleshooting.md) |

### Modules

| Module | Purpose | Needs |
| --- | --- | --- |
| [Unicorn](docs/modules/unicorn.md) | Demo: unicorn missions, vehicles and prompts | – |
| [Examples](docs/modules/examples.md) | Minimal prompt, resource and tool samples | – |
| [Server](docs/modules/server.md) | Exposes the effective server config (secrets masked) | – |
| [Chat](docs/modules/chat.md) | Local chat between agents, plus web UI | – |
| [Jira](docs/modules/jira.md) | Tickets, boards, sprints, team backlog, JQL search | `secrets.jira` |
| [Confluence](docs/modules/confluence.md) | Spaces, pages, search (CQL), comments, attachments | `secrets.confluence` |
| [GitLab](docs/modules/gitlab.md) | Projects, merge requests, pipelines, job logs, files | `secrets.gitlab` |
| [Bitbucket](docs/modules/bitbucket.md) | Projects, workspaces, branches | `secrets.bitbucket` |
| [Google](docs/modules/google.md) | Raw Google search results | – |
| [RSS](docs/modules/rss.md) | Configured feed list and feed reader | `rss.feeds` |
| [Weather](docs/modules/weather.md) | Current weather by city or coordinates | `secrets.openweathermap` |
| [Location](docs/modules/location.md) | Geolocation of the server's public IP | – |
| [Selenium](docs/modules/selenium.md) | Remote-control Firefox, Chrome or Edge | browser + WebDriver |
| [Matt Pocock skills](docs/modules/mattpocock.md) | Skills from the `mattpocock/skills` submodule as tools and prompts | submodule |
| [Leitstellenspiel](docs/modules/leitstellenspiel.md) | Mission data and scene prompt for leitstellenspiel.de | opt-in |

The overview of all modules, including the full tool list, is in [docs/modules/README.md](docs/modules/README.md).

## Project structure

```text
mcp.ts                  entry point: loads config, sets up proxy/fetch, starts stdio or HTTP transport
mods/                   modules (one file or folder per module) and shared helpers
  tools.ts              config/secrets loading, logging, module loader, default module list
  abstract.ts           registerMCPTool / registerMCPResource helpers
  express.ts            HTTP transport (stateless Streamable HTTP)
  proxy.ts              per-module proxy routing
  chat/                 agent chat module (code, design doc, manual, web UI, tests)
scripts/                helper scripts (Claude Code and Paperclip registration)
test/                   Jest tests for the modules and test helpers
assets/mattpocock/skills  git submodule with Matt Pocock's skills
example.config.json     sample non-secret configuration
example.secrets.json    sample credentials
.claude.json            sample MCP client entries (not read automatically)
.vscode/mcp.json        MCP servers for VS Code
stuff/                  ideas, conversations and Blender files from the demo
tmp/                    runtime data (chat store, cached missions), git-ignored
mcp.log                 log file, cleared on every start, git-ignored
```

## License

See [LICENSE](LICENSE).

---

Made with love, rainbows, and the magic of friendship by Mister Fluffy 🦄💖
