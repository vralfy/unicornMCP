# Configuration ✨

[← README](../README.md)

Every unicorn needs a little care plan, my blue friend! Ours lives in two JSON files. Both are optional, and both stay out of git:

| File | Content | Sample |
| --- | --- | --- |
| `config.json` | Non-secret settings: ports, prefixes, feeds, module options | [example.config.json](../example.config.json) |
| `secrets.json` | Credentials, proxy and extra modules | [example.secrets.json](../example.secrets.json) |

The server looks for both in the current working directory, unless you point somewhere else with `-c` / `-s` (see [running.md](running.md#magic-words-command-line-flags)).

## How the files are braided together 🎀

Like braiding a mane, but with JSON:

1. The built-in defaults (`mcpTools.defaultConfig` in [mods/tools.ts](../mods/tools.ts)) are **shallowly** merged with `config.json`. A top-level key in `config.json` replaces the default completely. So careful: if you put `mods` or `env` there, you replace the whole default list or object!
2. `secrets.json` is loaded into `config.secrets`. That's where modules find their credentials.
3. `mods` from `secrets.json` are merged into the module list by `className`: new ones are added, existing ones are updated. Afterwards every entry with `"disabled": true` goes for a nap and is removed. This is the gentlest way to add or disable modules.
4. Every key of `env` is copied into `process.env` on start.

## `config.json` reference

### The server itself

| Key | Default | Meaning |
| --- | --- | --- |
| `server` | `{ "name": "Unicorn MCP Server", "version": "1.0.0" }` | Server info reported to clients |
| `prefix` | `""` | Prefix for all tool/resource/prompt names. Overridden by `-p`. Underscores are removed. |
| `port` | `3000` | HTTP port in `--rainbowroad` mode |
| `path` | `/mcp` | HTTP path of the MCP endpoint |
| `transportOptions` | DNS rebinding protection off, `localhost` allowed | Passed to `StreamableHTTPServerTransport` |
| `logfile` | `<cwd>/mcp.log` | Log file, cleared on every start |
| `logprefixes` | unicorn emojis | Random prefixes for stderr log lines (please keep them sparkly 🦄) |
| `enableJsonOutput` | `false` | Unicorn tools return `json` content instead of text |
| `env` | `{ "NODE_TLS_REJECT_UNAUTHORIZED": "0" }` | Environment variables to set on start |
| `mods` | all default modules | Module list, see below. Prefer `secrets.json` for changes. |

### Module options

| Key | Module | Meaning |
| --- | --- | --- |
| `rss.feeds` | [RSS](modules/rss.md) | List of `{ category, id, name, url }` |
| `jira.teamBoardId` | [Jira](modules/jira.md) | Default board for `TeamBacklog` |
| `gitlab.useGitBeaker` | [GitLab](modules/gitlab.md) | Use the gitbeaker client instead of plain fetch for users/pipelines/projects |
| `bitbucket.workspace` | [Bitbucket](modules/bitbucket.md) | Fixed workspace; hides the `workspace` argument |
| `selenium.browser`, `selenium.driverPath` | [Selenium](modules/selenium.md) | Default browser (`firefox`, `chrome`, `edge`) and optional driver path(s) |
| `selenium.timeout`, `selenium.wait` | [Selenium](modules/selenium.md) | Delays in ms after start (500) and after each action (250) |
| `mattpocock.categories` | [Matt Pocock](modules/mattpocock.md) | Skill categories to load |
| `chat.*` | [Chat](modules/chat.md#configuration) | Storage dir, wait/poll intervals, web path |
| `<module>.useProxy` | any | Force proxy on/off for a module, see [proxy.md](proxy.md) |

## `secrets.json` reference 🤫

The treasure chest! Keep it closed and never share it, not even with Sparkle.

```jsonc
{
  // Add, replace or disable modules (merged by className)
  "mods": [
    { "file": "mods/leitstellenspiel.ts", "className": "mcpLeitstellenspiel" },
    { "file": "mods/selenium.ts", "className": "mcpSelenium", "disabled": true }
  ],

  // Outgoing HTTP proxy, see proxy.md
  "proxy": { "http": "http://proxy:8080", "https": "http://proxy:8080", "noProxy": ["localhost", "127.0.0.1"] },

  "openweathermap": { "apiKey": "…" },

  "jira": {
    "server": { "protocol": "https", "host": "jira.company.com/jira", "username": "user", "password": "…", "apiVersion": 2, "strictSSL": true },
    "teamBoardId": "1234"          // optional, alternative to config.json
  },

  "confluence": {
    "server": { "baseUrl": "https://confluence.company.com/confluence", "username": "user", "password": "…" }
    // or: "token": "<personal access token>"
  },

  "gitlab": { "server": { "host": "https://gitlab.company.com", "token": "<personal access token>" } },

  "sonarqube": { "server": { "host": "https://sonarqube.company.com", "token": "<user token>" } },
    // or: "username": "user", "password": "…"

  "bitbucket": { "server": { "baseUrl": "https://git.company.com", "auth": { "username": "user", "password": "…" } } },

  "rss": { "feeds": [] }           // optional, replaces config.json rss
}
```

Which keys each module reads exactly is written on its own page in [docs/modules](modules/README.md).

## The module list (who lives in which stable)

A module entry looks like this:

```json
{ "file": "mods/jira.ts", "className": "mcpJira", "disabled": false }
```

- `file` is relative to the working directory.
- `className` is the name of the exported object with a `register` function.
- Awake by default: examples, server, unicorn, location, weather, bitbucket, confluence, jira, gitlab, sonarqube, google, rss, selenium, mattpocock, chat.
- Sleeping by default: **leitstellenspiel**. Wake it up via `secrets.json` as shown above.

Modules without credentials (Jira, Confluence, GitLab, SonarQube, Bitbucket, Weather) politely refuse to register and write an error into the log. The server keeps trotting along. If the message bothers you, give the module a nap with `"disabled": true`.

Want to build a brand-new stable? Read [architecture.md](architecture.md#writing-a-module). 🌸
