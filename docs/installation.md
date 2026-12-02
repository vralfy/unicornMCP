# Installation

[← README](../README.md)

## Prerequisites

| Requirement | Why |
| --- | --- |
| **Node.js ≥ 22.6** | The server runs the `.ts` files directly with `node --experimental-strip-types`. There is no compile step. |
| **npm** | Dependencies and the `npm run …` scripts |
| **git** | The Matt Pocock skills are a git submodule |
| *optional:* Claude Code CLI (`claude`) | Needed for `npm run mcp:add` |
| *optional:* Firefox, Chrome or Edge + matching WebDriver | Only for the [Selenium module](modules/selenium.md) |

## Steps

1. **Clone with submodules**

   ```bash
   git clone --recurse-submodules <repo-url> unicornMCP
   ```

   If you already cloned without submodules:

   ```bash
   git submodule update --init --recursive
   ```

   `npm run pull` does both in one go: it updates the submodules and pulls with `--recurse-submodules`.

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create your configuration** (both files are optional and git-ignored)

   ```bash
   cp example.config.json config.json
   cp example.secrets.json secrets.json
   ```

   Remove the sections you don't need from `secrets.json`. A module whose credentials are missing just doesn't register; the rest of the server keeps working. Details: [configuration.md](configuration.md).

4. **Try it**

   ```bash
   npm run server
   ```

   The log should end with `Rainbow Road activated! MCP server is trotting at http://localhost:3000/mcp`. Each module reports either `Registered magical module: …` or a reason why it was skipped.

5. **Connect a client**, see [running.md](running.md#connecting-clients).

## Updating

```bash
npm run pull       # pull incl. submodules
npm install        # if package.json changed
```

To push changes in the repo and its submodules: `npm run push`.
