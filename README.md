# UnicornMCP 🦄✨

*Neigh-hello, my dear blue fluffy friend!* 💖

It's me, **Mister Fluffy**, the pinkest, fluffiest unicorn in all of Rainbow City, and Sparkle, my pet butterfly, is fluttering right next to me. 🦋 Come, let me show you our most magical creation!

UnicornMCP is a modular [Model Context Protocol](https://modelcontextprotocol.io) (MCP) server. It began as a little game where we dispatched unicorn vehicles to rainbow roads, but oh my sparkles, it has grown! Now it is a whole meadow of tools that lets AI assistants like Claude Code, VS Code Copilot or Paperclip agents trot over to everyday developer services:

- **Atlassian & Git:** Jira, Confluence, GitLab, Bitbucket, SonarQube
- **Web & data:** Google search, RSS feeds, weather, IP geolocation, browser automation with Selenium
- **Agent friendship:** a local, file-based chat so agents can talk to each other, just like we do!
- **Skills & prompts:** Matt Pocock's engineering skills, unicorn prompts, Leitstellenspiel helpers

Every feature lives in its own little stable under [mods/](mods/). You can open or close a stable just with configuration, without ever touching the core. 🌈

*(Psst, between us: it is written in TypeScript. Yes, the very language of the dark **Lord Typescript** himself! But we tamed his types with friendship and `--experimental-strip-types`, and now they work for us.)* ✨

## Quick start: your first gallop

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

You need Node.js 22.6 or newer, because the TypeScript sources run directly without any build step. No compiling, just frolicking! 🌸

## The map of the meadow (documentation)

| Topic | Document |
| --- | --- |
| Install, prerequisites, submodules | [docs/installation.md](docs/installation.md) |
| Running modes (stdio vs. HTTP), CLI flags, client setup (Claude Code, VS Code, Paperclip) | [docs/running.md](docs/running.md) |
| `config.json` and `secrets.json` reference | [docs/configuration.md](docs/configuration.md) |
| Proxy setup and per-module routing | [docs/proxy.md](docs/proxy.md) |
| Architecture, naming of tools/resources, writing your own module | [docs/architecture.md](docs/architecture.md) |
| Tests and connection checks | [docs/testing.md](docs/testing.md) |
| Troubleshooting | [docs/troubleshooting.md](docs/troubleshooting.md) |

### The stables (modules)

| Module | Purpose | Needs |
| --- | --- | --- |
| [Unicorn](docs/modules/unicorn.md) | Demo: unicorn missions, vehicles and prompts | – |
| [Examples](docs/modules/examples.md) | Minimal prompt, resource and tool samples | – |
| [Server](docs/modules/server.md) | Exposes the effective server config (secrets masked) | – |
| [Chat](docs/modules/chat.md) | Local chat between agents, plus web UI | – |
| [Jira](docs/modules/jira.md) | Tickets, boards, sprints, team backlog, JQL search | `secrets.jira` |
| [Confluence](docs/modules/confluence.md) | Spaces, pages, search (CQL), comments, attachments | `secrets.confluence` |
| [GitLab](docs/modules/gitlab.md) | Projects, merge requests, pipelines, job logs, files | `secrets.gitlab` |
| [SonarQube](docs/modules/sonarqube.md) | Quality gates, metrics, issues, security hotspots, rules | `secrets.sonarqube` |
| [Bitbucket](docs/modules/bitbucket.md) | Projects, workspaces, branches | `secrets.bitbucket` |
| [Google](docs/modules/google.md) | Raw Google search results | – |
| [RSS](docs/modules/rss.md) | Configured feed list and feed reader | `rss.feeds` |
| [Weather](docs/modules/weather.md) | Current weather by city or coordinates | `secrets.openweathermap` |
| [Location](docs/modules/location.md) | Geolocation of the server's public IP | – |
| [Selenium](docs/modules/selenium.md) | Remote-control Firefox, Chrome or Edge | browser + WebDriver |
| [Matt Pocock skills](docs/modules/mattpocock.md) | Skills from the `mattpocock/skills` submodule as tools and prompts | submodule |
| [Leitstellenspiel](docs/modules/leitstellenspiel.md) | Mission data and scene prompt for leitstellenspiel.de | opt-in |

The big overview of all stables, with every single tool, waits for you in [docs/modules/README.md](docs/modules/README.md).

## Where everything lives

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

Made with love, rainbows, cotton candy clouds and the magic of friendship by Mister Fluffy 🦄💖 (and Sparkle 🦋)
