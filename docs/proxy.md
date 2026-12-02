# Proxy and TLS

[← README](../README.md) · [Configuration](configuration.md)

Corporate networks often need an HTTP proxy for the internet but direct access to internal hosts like Jira or GitLab. UnicornMCP decides **per module and per request** whether to use the proxy.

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

## Decision rules

For a request of module `<module>` (lower case, e.g. `jira`), the first match wins:

1. No `proxy` in `secrets.json` → **direct**.
2. An explicit boolean `useProxy`, checked in this order:
   - `secrets.json` → `<module>.useProxy`
   - `secrets.json` → `<module>.server.useProxy`
   - `config.json` → `<module>.useProxy`
3. The target host matches `noProxy` → **direct**.
4. Otherwise → **via proxy**.

Example: force GitLab to bypass the proxy:

```json
// config.json
{ "gitlab": { "useProxy": false } }
```

The logic is in [mods/proxy.ts](../mods/proxy.ts) and covered by [test/proxy.test.ts](../test/proxy.test.ts).

## How it is wired

[mcp.ts](../mcp.ts) builds the HTTP stack before any module loads:

- An undici `Agent` (and a `ProxyAgent` if a proxy is configured) with `rejectUnauthorized: false`.
- `globalThis.fetch` is replaced by undici's fetch, because Node's built-in fetch ignores `setGlobalDispatcher`. Native `Request` objects (as used by gitbeaker) are unwrapped first.
- Modules receive these helpers on `config.proxy`:

| Helper | Use |
| --- | --- |
| `fetchFor(module)` | Returns a fetch that applies the decision rules above. **Use this in new modules.** |
| `fetch` | Always direct |
| `fetchProxy` | Always via proxy (if configured) |
| `useProxyFor(module, url)` | The bare decision |
| `uriFor(module, url)` | Proxy URI or `null`, for libraries with their own HTTP client (Jira uses this for `postman-request`) |

## TLS

TLS certificate checks are **disabled** by default (`NODE_TLS_REJECT_UNAUTHORIZED=0` and `rejectUnauthorized: false`). This is meant for proxies with TLS inspection and internal CAs. If you don't need it, override `env` in `config.json`. Note that `rejectUnauthorized: false` on the undici agents is hard-coded in `mcp.ts`.
