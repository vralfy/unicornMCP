# Google module

[← Modules](README.md) · Source: [mods/google.ts](../../mods/google.ts) · Tests: [test/google.test.ts](../../test/google.test.ts)

| Tool | Arguments | Result |
| --- | --- | --- |
| `googlesearch` | `query` | Raw HTML of `https://google.com/search?q=<query>` |

Also available as resource `google://search/{query}`.

No configuration needed. The result is unparsed HTML and can be large. Google may answer automated requests with a consent page or a CAPTCHA. For interactive browsing use the [Selenium module](selenium.md).
