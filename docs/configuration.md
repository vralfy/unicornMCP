# Configuration

[← README](../README.md)

The server reads two JSON files, both optional and both git-ignored:

| File | Content | Sample |
| --- | --- | --- |
| `config.json` | Non-secret settings: ports, prefixes, feeds, module options | [example.config.json](../example.config.json) |
| `secrets.json` | Credentials, proxy and extra modules | [example.secrets.json](../example.secrets.json) |

Both are looked up in the current working directory unless set with `-c` / `-s` (see [running.md](running.md#command-line-flags)).

## How the files are merged

1. Built-in defaults (`mcpTools.defaultConfig` in [mods/tools.ts](../mods/tools.ts)) are **shallowly** merged with `config.json`. A top-level key in `config.json` replaces the default completely. Example: if you set `mods` or `env` there, you replace the whole default list or object.
2. `secrets.json` is loaded into `config.secrets`. Modules read their credentials from there.
3. `mods` from `secrets.json` are merged into the module list by `className`: new entries are appended, existing ones are updated. Afterwards all entries with `"disabled": true` are removed. This is the recommended way to add or disable modules.
4. Every key of `env` is copied to `process.env` on start.

## `config.json` reference

### Server

| Key | Default | Meaning |
| --- | --- | --- |
| `server` | `{ "name": "Unicorn MCP Server", "version": "1.0.0" }` | Server info reported to clients |
| `prefix` | `""` | Prefix for all tool/resource/prompt names. Overridden by `-p`. Underscores are removed. |
| `port` | `3000` | HTTP port in `--rainbowroad` mode |
| `path` | `/mcp` | HTTP path of the MCP endpoint |
| `transportOptions` | DNS rebinding protection off, `localhost` allowed | Passed to `StreamableHTTPServerTransport` |
| `logfile` | `<cwd>/mcp.log` | Log file, cleared on every start |
| `logprefixes` | unicorn emojis | Random prefixes for stderr log lines |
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

## `secrets.json` reference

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

  "bitbucket": { "server": { "baseUrl": "https://git.company.com", "auth": { "username": "user", "password": "…" } } },

  "rss": { "feeds": [] }           // optional, replaces config.json rss
}
```

Which keys each module reads exactly is listed on its page in [docs/modules](modules/README.md).

## Module list

A module entry has the form:

```json
{ "file": "mods/jira.ts", "className": "mcpJira", "disabled": false }
```

- `file` is relative to the working directory.
- `className` is the name of the exported object with a `register` function.
- Enabled by default: examples, server, unicorn, location, weather, bitbucket, confluence, jira, gitlab, google, rss, selenium, mattpocock, chat.
- Not enabled by default: **leitstellenspiel**. Add it via `secrets.json` as shown above.

Modules without credentials (Jira, Confluence, GitLab, Bitbucket, Weather) refuse to register and log an error. The server keeps running. To silence that, disable them with `"disabled": true`.

How to write your own module: [architecture.md](architecture.md#writing-a-module).
