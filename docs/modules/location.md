# Location module 🗺️

[← Modules](README.md) · Source: [mods/location.ts](../../mods/location.ts) · Tests: [test/location.test.ts](../../test/location.test.ts)

Where in the wide world is our meadow? Let's find out!

| Tool | Arguments | Result |
| --- | --- | --- |
| `locationgeolocation` | – | Geolocation of the public IP the request comes from (city, country, lat/lon, ISP, …) via <http://ip-api.com/json/> |

Also available as resource `location://geolocation`.

Nothing to configure. Behind a proxy you get the location of the proxy's exit door, not your own desk. Errors come back as text instead of failing the call.
