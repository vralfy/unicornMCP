# Matt Pocock skills module 🎓

[← Modules](README.md) · Source: [mods/mattpocock.ts](../../mods/mattpocock.ts)

Even unicorns go to school! This stable brings the skills from [mattpocock/skills](https://github.com/mattpocock/skills) to every MCP client, as tools, resources and prompts. Each one returns the skill's `SKILL.md`.

## Prerequisites

The skills live in a git submodule in `assets/mattpocock/skills`:

```bash
git submodule update --init --recursive    # or: npm run pull
```

Without the submodule the module simply registers nothing (no error, no tears).

## Configuration

`config.json` (optional):

```json
"mattpocock": { "categories": ["engineering", "in-progress", "productivity"] }
```

Every subfolder of `assets/mattpocock/skills/skills/<category>/` becomes one skill.

## Naming

For skill `tdd` in category `engineering`:

| Kind | Name |
| --- | --- |
| Tool | `mattpocockskill_engineering_tdd` |
| Resource | `mattpocock://skill_engineering_tdd` |
| Prompt | `skill_engineering_tdd` (no server prefix) |

Examples: `…_engineering_code-review`, `…_engineering_diagnosing-bugs`, `…_engineering_to-spec`, `…_productivity_grill-me`, `…_productivity_handoff`.

Skills are read fresh on every call, so `npm run pull` updates their content without a restart. New skills need a restart (and for Paperclip a new `npm run paperclip:register`).

> **Sparkle's tip 🦋:** with all categories loaded you get about 35 extra prompts. If a client's prompt list gets too crowded, load fewer categories.
