# Examples module 🌱

[← Modules](README.md) · Source: [mods/examples.ts](../../mods/examples.ts)

The tiniest stable of all: one prompt, one resource and one tool, registered directly with the SDK. Perfect for little foals who want to see what the three MCP building blocks look like on the wire.

| Kind | Name | Arguments | Behaviour |
| --- | --- | --- | --- |
| Prompt | `exampleprompt` | `txt` | Asks the model to check `txt` for spelling and grammar |
| Resource | `exampleresource://{message}` | `message` | Returns `Resource echo: <message>` |
| Tool | `exampletool` | `message` | Returns the message backwards: `Tool echo: …` |

For new modules, please use the helpers in [mods/abstract.ts](../../mods/abstract.ts), see [Writing a module](../architecture.md#writing-a-module).
