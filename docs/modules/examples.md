# Examples module

[← Modules](README.md) · Source: [mods/examples.ts](../../mods/examples.ts)

Minimal samples of the three MCP building blocks, registered directly with the SDK. A good starting point to see how prompts, resources and tools look on the wire.

| Kind | Name | Arguments | Behaviour |
| --- | --- | --- | --- |
| Prompt | `exampleprompt` | `txt` | Asks the model to check `txt` for spelling and grammar |
| Resource | `exampleresource://{message}` | `message` | Returns `Resource echo: <message>` |
| Tool | `exampletool` | `message` | Returns the message reversed: `Tool echo: …` |

For new modules prefer the helpers in [mods/abstract.ts](../../mods/abstract.ts), see [Writing a module](../architecture.md#writing-a-module).
