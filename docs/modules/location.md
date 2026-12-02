# Location module

[← Modules](README.md) · Source: [mods/location.ts](../../mods/location.ts) · Tests: [test/location.test.ts](../../test/location.test.ts)

| Tool | Arguments | Result |
| --- | --- | --- |
| `locationgeolocation` | – | Geolocation of the public IP the request comes from (city, country, lat/lon, ISP, …) via <http://ip-api.com/json/> |

Also available as resource `location://geolocation`.

No configuration needed. Behind a proxy this is the location of the proxy's exit IP. Errors are returned as text instead of failing the call.
