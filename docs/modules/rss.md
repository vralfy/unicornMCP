# RSS module 📰

[← Modules](README.md) · Source: [mods/rss.ts](../../mods/rss.ts) · Tests: [test/rss.test.ts](../../test/rss.test.ts)

The morning newspaper of Rainbow City! This stable lists your configured feeds and reads any RSS/Atom feed with [rss-parser](https://www.npmjs.com/package/rss-parser).

## Configuration

`config.json` (or `secrets.json`, which wins if both have it):

```json
"rss": {
  "feeds": [
    { "category": "technology", "id": "heiseonline", "name": "heise online News", "url": "https://www.heise.de/rss/heise.rdf" }
  ]
}
```

A lovely source of German feeds: <https://www.rss-verzeichnis.de/>.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `rssfeedsgetfeeds` | – | The configured feed list |
| `rssfeedsgetfeed` | `url` | Parsed feed (title, items, …); any URL, not only configured ones |

Resources: `rssfeeds://getfeeds`, `rssfeeds://getfeed/{url}`.
