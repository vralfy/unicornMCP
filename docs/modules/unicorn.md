# Unicorn module 🦄

[← Modules](README.md) · Source: [mods/unicorn.ts](../../mods/unicorn.ts)

Oh, this one is my absolute favourite, my blue friend, because it's where everything began!

In Rainbow City we unicorns are the main way to get around. But sometimes there are traffic jams, rainbow roads lose their colours, and a horn stops shining right before the big parade. That's when the MCP server sends out special unicorn teams to make everything sparkle again.

All data is dreamed up in memory; nothing is stored anywhere.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `unicornListVehicles` | – | 10 vehicles (2 per type) with a random status: `available`, `busy` or `in maintenance` |
| `unicornListMissions` | – | 20 missions (IDs 100–119) cycling through the five mission types below |
| `unicornAssignVehicles` | `missionId: number`, `vehicles: string[]` | A sparkly confirmation; the assignment is only written into the diary |

With `"enableJsonOutput": true` in `config.json` the list tools return `json` content instead of text.

## Prompts

| Prompt | Arguments | Purpose |
| --- | --- | --- |
| `unicorn` | `txt` | Puts my very own personality from [.vscode/prompts/basic.prompt.md](../../.vscode/prompts/basic.prompt.md) in front of your text, so the model talks just like me! |
| `unicornNameGenerator` | `color`, `food`, `mood`, `expertise` | Asks for a brand-new unicorn name |
| `unicornSend` | – | Asks the model to look at missions and vehicles and send available unicorns as cleverly as possible |

## Missions

| Mission | Situation | Vehicles |
| --- | --- | --- |
| Unicorn Jam Clearance | A group of unicorns is blocking a rainbow intersection | Wrangler, Guide |
| Rainbow Road Repair | A section of the rainbow road has faded | Engineer |
| Horn Polishing Emergency | A horn lost its shine right before the parade | Polisher |
| Magical Snack Delivery | Hungry unicorns refuse to move | Courier |
| Lost Pegasus Assistance | A confused pegasus causes traffic chaos | Guide, Wrangler |

## Vehicles

Unicorn Wrangler · Rainbow Engineer · Horn Polisher · Snack Courier · Pegasus Guide

## Let's play

Run the `unicornSend` prompt, or simply ask: *"Check the unicorn missions and send available unicorns. Don't send busy ones or ones in maintenance."*

More dreamy ideas for the demo are collected in [stuff/ideas.md](../../stuff/ideas.md). 🌈
