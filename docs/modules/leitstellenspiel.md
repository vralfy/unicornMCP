# Leitstellenspiel module 🚒

[← Modules](README.md) · Source: [mods/leitstellenspiel.ts](../../mods/leitstellenspiel.ts) · Tests: [test/leitstellenspiel.test.ts](../../test/leitstellenspiel.test.ts)

Dispatching is in our blood, my blue friend! We send unicorns to rainbow roads, and in the browser game [leitstellenspiel.de](https://www.leitstellenspiel.de) you send fire engines, ambulances and police cars. This stable loads a mission description and turns it into a compact scene entry with all the vehicles it needs.

## Enabling

This stable is **asleep by default**. Wake it up in `secrets.json`:

```json
"mods": [{ "file": "mods/leitstellenspiel.ts", "className": "mcpLeitstellenspiel" }]
```

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `leitstellenspielmission` | `missionId` (letters, digits, `_`, `-`) | `<body>` of `https://www.leitstellenspiel.de/einsaetze/<missionId>` |

Also available as resource `leitstellenspiel://mission/{missionId}`.

Pages are kept in `tmp/missions/<missionId>.html`. Error answers are not kept. Delete the file to fetch a mission again.

## Prompt

`Leitstellenspiel_create_scene` (argument `txt` = mission ID) asks the model to load the mission with the tool and produce an entry like:

```json
"{missionId}": { "LF": 3, "RW": 1, "RTW": 2 }, // {mission title}
```

The prompt contains the mapping of German vehicle names to short keys (e.g. Löschfahrzeug → `LF`, Drehleiter → `DLK`, Funkstreifenwagen → `POL`), skips vehicles with a probability below 50 %, and adds one RTW per expected patient.

In VS Code Copilot sessions, MCP prompts are not exposed as slash commands. Start a new chat in this workspace and use `/leitstellenspiel-create-scene 42` instead. The [workspace skill](../../.github/skills/leitstellenspiel-create-scene/SKILL.md) follows the same instructions and requires the mission tool above.
