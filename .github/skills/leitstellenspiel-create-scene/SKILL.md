---
name: leitstellenspiel-create-scene
description: Create a Leitstellenspiel scene entry for a mission using the mission ID and vehicle mapping.
disable-model-invocation: true
---

# Create a Leitstellenspiel scene

1. Read the `createSceneInstruction` array in [leitstellenspiel.ts](../../../mods/leitstellenspiel.ts) and follow its instructions.
2. Use the mission ID supplied after the slash command. If none was supplied, ask for it.
3. Use the `leitstellenspielmission` MCP tool to retrieve the mission data. If the tool is unavailable, explain that the Leitstellenspiel module must be enabled.
4. Return the scene entry and explain its vehicle types. Do not modify files.
