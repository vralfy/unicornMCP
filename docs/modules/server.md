# Server module

[← Modules](README.md) · Source: [mods/server.ts](../../mods/server.ts)

Exposes the effective server configuration as a resource. Useful to check which prefix, port, modules and module options are active.

| Resource | Content |
| --- | --- |
| `server://config` | The merged `config` object. `secrets` is replaced by `--- that is secret ---`. |

No configuration needed.
