# Unicorn module 🦄

[← Modules](README.md) · Source: [mods/unicorn.ts](../../mods/unicorn.ts)

The original demo of this project. In a magical city unicorns are the main mode of transportation. Traffic jams happen, rainbow roads fade, and horns lose their shine. The MCP server dispatches specialized unicorn teams to fix it.

All data is generated in memory; nothing is persisted.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `unicornListVehicles` | – | 10 vehicles (2 per type) with a random status: `available`, `busy` or `in maintenance` |
| `unicornListMissions` | – | 20 missions (IDs 100–119) cycling through the five mission types below |
| `unicornAssignVehicles` | `missionId: number`, `vehicles: string[]` | Sparkly confirmation; the assignment is only logged |

With `"enableJsonOutput": true` in `config.json` the list tools return `json` content instead of text.

## Prompts

| Prompt | Arguments | Purpose |
| --- | --- | --- |
| `unicorn` | `txt` | Prepends the persona from [.vscode/prompts/basic.prompt.md](../../.vscode/prompts/basic.prompt.md) (Mister Fluffy, the pink fluffy unicorn) to your text |
| `unicornNameGenerator` | `color`, `food`, `mood`, `expertise` | Asks for a unicorn name |
| `unicornSend` | – | Asks the model to list missions and vehicles and dispatch available unicorns efficiently |

## Missions

| Mission | Situation | Vehicles |
| --- | --- | --- |
| Unicorn Jam Clearance | A group of unicorns blocks a rainbow intersection | Wrangler, Guide |
| Rainbow Road Repair | A section of the rainbow road has faded | Engineer |
| Horn Polishing Emergency | A horn lost its shine right before the parade | Polisher |
| Magical Snack Delivery | Hungry unicorns refuse to move | Courier |
| Lost Pegasus Assistance | A confused pegasus causes traffic chaos | Guide, Wrangler |

## Vehicles

Unicorn Wrangler · Rainbow Engineer · Horn Polisher · Snack Courier · Pegasus Guide

## Try it

Run the `unicornSend` prompt, or ask: *"Check the unicorn missions and send available unicorns. Don't send busy ones or ones in maintenance."*

More ideas for the demo are collected in [stuff/ideas.md](../../stuff/ideas.md).
