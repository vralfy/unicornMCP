# Proxy and TLS 🌉

[← README](../README.md) · [Configuration](configuration.md)

Sometimes, my blue friend, the way out of the company meadow leads over a big guarded bridge: the HTTP proxy. But to visit our neighbours inside the meadow (Jira, GitLab, …) we don't want to take the bridge at all! So UnicornMCP decides **for every module and every request** whether to cross the bridge or trot directly.

## Configuration

In `secrets.json`:

```json
"proxy": {
  "http": "http://my.proxy.com:123",
  "https": "http://my.proxy.com:123",
  "noProxy": ["localhost", "127.0.0.1", "company.com"]
}
```

`noProxy` entries match the host name exactly or as a domain suffix: `company.com` matches `jira.company.com`. A leading `.` or `*.` is ignored.

## The bridge rules

For a request of module `<module>` (lower case, e.g. `jira`), the first rule that fits wins:

1. No `proxy` in `secrets.json` → **direct**. (No bridge, no troll, easy!)
2. An explicit boolean `useProxy`, checked in this order:
   - `secrets.json` → `<module>.useProxy`
   - `secrets.json` → `<module>.server.useProxy`
   - `config.json` → `<module>.useProxy`
3. The target host matches `noProxy` → **direct**.
4. Otherwise → **via proxy**.

Example: GitLab should never cross the bridge:

```json
// config.json
{ "gitlab": { "useProxy": false } }
```

The magic lives in [mods/proxy.ts](../mods/proxy.ts) and is guarded by [test/proxy.test.ts](../test/proxy.test.ts).

## How the bridge is built

[mcp.ts](../mcp.ts) builds the whole HTTP stack before any module wakes up:

- An undici `Agent` (and a `ProxyAgent` if a proxy is configured) with `rejectUnauthorized: false`.
- `globalThis.fetch` is replaced by undici's fetch, because Node's built-in fetch simply ignores `setGlobalDispatcher`. How rude! Native `Request` objects (gitbeaker loves those) are gently unwrapped first.
- Modules find these helpers on `config.proxy`:

| Helper | Use |
| --- | --- |
| `fetchFor(module)` | Returns a fetch that follows the bridge rules above. **Use this in new modules.** |
| `fetch` | Always direct |
| `fetchProxy` | Always via proxy (if configured) |
| `useProxyFor(module, url)` | Just the decision |
| `uriFor(module, url)` | Proxy URI or `null`, for libraries with their own HTTP client (Jira uses this for `postman-request`) |

## TLS

Certificate checks are **switched off** by default (`NODE_TLS_REJECT_UNAUTHORIZED=0` and `rejectUnauthorized: false`). That's for proxies that peek into TLS traffic and for internal certificate authorities. If you don't need it, override `env` in `config.json`. But know this: `rejectUnauthorized: false` on the undici agents is written directly in `mcp.ts`, so that part stays as it is.
