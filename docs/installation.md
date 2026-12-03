# Installation 🦄

[← README](../README.md)

Oh, how wonderful, my blue friend, you want your very own UnicornMCP! Let's get your stable ready. It only takes a few hoof-steps. ✨

## What you need before we trot off

| Requirement | Why |
| --- | --- |
| **Node.js ≥ 22.6** | The server runs the `.ts` files directly with `node --experimental-strip-types`. There is no compile step. |
| **npm** | Dependencies and the `npm run …` scripts |
| **git** | The Matt Pocock skills are a git submodule |
| *optional:* Claude Code CLI (`claude`) | Needed for `npm run mcp:add` |
| *optional:* Firefox, Chrome or Edge + matching WebDriver | Only for the [Selenium module](modules/selenium.md) |

## Hoof-step by hoof-step

1. **Clone with submodules** (the skills live in a little side meadow)

   ```bash
   git clone --recurse-submodules <repo-url> unicornMCP
   ```

   Did you already clone without them? No worries, it happens to the best unicorns:

   ```bash
   git submodule update --init --recursive
   ```

   `npm run pull` does both at once: it updates the submodules and pulls with `--recurse-submodules`.

2. **Install the dependencies**

   ```bash
   npm install
   ```

3. **Create your configuration** (both files are optional and git-ignored, so your secrets stay as safe as Sparkle's favourite flower 🌸)

   ```bash
   cp example.config.json config.json
   cp example.secrets.json secrets.json
   ```

   Remove the sections you don't need from `secrets.json`. A module without its credentials simply stays in its stable; all the others keep frolicking happily. Details: [configuration.md](configuration.md).

4. **Take your first gallop**

   ```bash
   npm run server
   ```

   The log should end with `Rainbow Road activated! MCP server is trotting at http://localhost:3000/mcp`. Every module says either `Registered magical module: …` or tells you why it stayed home.

5. **Invite a friend:** connect a client, see [running.md](running.md#connecting-clients).

## Keeping your stable fresh

```bash
npm run pull       # pull incl. submodules
npm install        # if package.json changed
```

To push changes in the repo and all its submodules: `npm run push`. 🌈
