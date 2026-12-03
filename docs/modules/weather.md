# Weather module 🌦️

[← Modules](README.md) · Source: [mods/weather.ts](../../mods/weather.ts) · Tests: [test/weather.test.ts](../../test/weather.test.ts)

Rainbow showers or glitter storms today? This stable asks [OpenWeatherMap](https://openweathermap.org/api) (API 2.5 `weather` endpoint) for the current weather.

## Configuration

`secrets.json` (required):

```json
"openweathermap": { "apiKey": "<your key>" }
```

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `weathercity` | `city` (2–100 characters) | Current weather of the city |
| `weathercoordinates` | `lat` (−90…90), `lon` (−180…180) | Current weather at the coordinates |

Resources: `weather://city/{city}`, `weather://coordinates/{lat}/{lon}`.

Values come in OpenWeatherMap's default units, so temperatures are in Kelvin (brrr, sounds chilly, but it's just a number!). Pair it with the [Location module](location.md) to get the weather right where the server is standing.
