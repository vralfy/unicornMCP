# Selenium module 🖱️

[← Modules](README.md) · Source: [mods/selenium.ts](../../mods/selenium.ts) · Tests: [test/selenium.test.ts](../../test/selenium.test.ts)

Hold on to your mane, my blue friend: with this stable the model can ride a real browser! Open pages, read the source, click and type, all through [selenium-webdriver](https://www.npmjs.com/package/selenium-webdriver). Supported browsers: **Firefox** (default), **Chrome** and **Edge**.

## Prerequisites

The browser itself plus its WebDriver, its faithful saddle:

| Browser | Driver | Download |
| --- | --- | --- |
| `firefox` | geckodriver | <https://github.com/mozilla/geckodriver/releases/> |
| `chrome` | chromedriver | <https://googlechromelabs.github.io/chrome-for-testing/#stable> |
| `edge` | msedgedriver | <https://developer.microsoft.com/microsoft-edge/tools/webdriver/> |

Without `driverPath`, Selenium Manager looks for the driver on the `PATH` and downloads a matching one if it's missing. Behind a corporate proxy that download may get stuck at the bridge. Then download the driver yourself (its version must match the installed browser) and set `driverPath`. `chromedriver.exe` and `geckodriver.exe` in the repo root are git-ignored, so you can put them right there.

## Configuration

`config.json` (all optional):

```json
"selenium": {
  "browser": "chrome",
  "driverPath": "chromedriver.exe",
  "timeout": 500,
  "wait": 250
}
```

| Key | Default | Meaning |
| --- | --- | --- |
| `browser` | `firefox` | Default browser: `firefox`, `chrome` or `edge`. Any other value keeps the module in its stable (it won't register). |
| `driverPath` | – | Path to the driver. A string applies to the default browser only. A map sets one path per browser, e.g. `{ "chrome": "chromedriver.exe", "firefox": "geckodriver.exe" }`. Relative paths start from the working directory. |
| `timeout` | 500 ms | Pause after opening the first page |
| `wait` | 250 ms | Pause after each action |

Page load timeout is 10 s and implicit wait 1 s (written directly in the code).

## Tools

Sessions live in the memory of the server process. A session started over stdio is only visible to that one client.

| Tool | Arguments | Result |
| --- | --- | --- |
| `seleniumstart` | `url`, `browser?` | Starts a maximized browser on `url` and returns the `sessionId`. `browser` overrides the configured default. |
| `seleniumstop` | `sessionId` | Closes the browser and returns the remaining sessions |
| `seleniumsessions` | – | Active sessions incl. their browser |
| `seleniumopenurl` | `sessionId`, `url` | Navigate |
| `seleniumreload` | `sessionId` | Reload |
| `seleniumsource` | `sessionId` | `<body>` content without scripts, styles and comments |
| `seleniumclick` | `sessionId`, `xpath` | Click an element |
| `seleniumentervalue` | `sessionId`, `xpath`, `value` | Clear a field, type the value, press Tab |
| `seleniumpresskey` | `sessionId`, `key` | A single character or a Selenium key name like `ENTER`, `TAB`, `ARROW_DOWN` |
| `seleniumpresskeys` | `sessionId`, `keys[]` | Several keys |

Resources: `selenium://sessions`, `selenium://source/{sessionId}`.

## A typical ride

1. `seleniumstart` with a URL (and maybe `browser: "chrome"`) → remember the `sessionId`
2. `seleniumsource` → find the XPaths of the elements you need
3. `seleniumclick` / `seleniumentervalue` / `seleniumpresskey`
4. `seleniumstop` when you're done, otherwise the browser keeps standing in the meadow until the server goes to sleep
