# Google module 🔍

[← Modules](README.md) · Source: [mods/google.ts](../../mods/google.ts) · Tests: [test/google.test.ts](../../test/google.test.ts)

Sometimes even a wise unicorn has to look something up!

| Tool | Arguments | Result |
| --- | --- | --- |
| `googlesearch` | `query` | Raw HTML of `https://google.com/search?q=<query>` |

Also available as resource `google://search/{query}`.

Nothing to configure. The answer is unparsed HTML and can be quite a big haystack. Google may also answer automated visitors with a consent page or a CAPTCHA. For real browsing, saddle up the [Selenium module](selenium.md).
