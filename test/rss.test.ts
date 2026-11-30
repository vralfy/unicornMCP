import { defineConnectionSuite, loadTestConfig } from "./helpers/connectionProbe";
import { mcpRSS } from "../mods/rss";
import { callTool, callToolJson, createFakeMcp, createTestConfig, textResponse } from "./helpers/moduleHarness";

const feedXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Unicorn News</title>
    <link>https://unicorn.example.com</link>
    <item><title>Rainbow spotted</title><link>https://unicorn.example.com/1</link><pubDate>Mon, 30 Nov 2026 08:00:00 GMT</pubDate></item>
    <item><title>Glitter shortage</title><link>https://unicorn.example.com/2</link></item>
  </channel>
</rss>`;

describe("mcpRSS", () => {
  const feeds = [{ category: 'technology', id: 'unicorn', name: 'Unicorn News', url: 'https://unicorn.example.com/rss' }];

  const setup = async (overrides: Record<string, any>) => {
    const { config, fetchMock } = createTestConfig(overrides);
    const mcp = createFakeMcp();
    await mcpRSS.register(config, mcp, undefined);
    return { config, fetchMock, mcp };
  };

  it("registers the tools", async () => {
    const { mcp } = await setup({ rss: { feeds } });
    expect(Object.keys(mcp.tools).sort()).toEqual(['rssfeedsgetfeed', 'rssfeedsgetfeeds']);
  });

  it("lists the feeds from config.json", async () => {
    const { mcp } = await setup({ rss: { feeds } });
    expect(await callToolJson(mcp, 'rssfeedsgetfeeds')).toEqual(feeds);
  });

  it("prefers the feeds from secrets.json", async () => {
    const secretFeeds = [{ id: 'secret', url: 'https://secret.example.com/rss' }];
    const { mcp } = await setup({ rss: { feeds }, secrets: { rss: { feeds: secretFeeds } } });
    expect(await callToolJson(mcp, 'rssfeedsgetfeeds')).toEqual(secretFeeds);
  });

  it("fetches and parses a feed through the rss proxy route", async () => {
    const { mcp, fetchMock, config } = await setup({ rss: { feeds } });
    fetchMock.mockResolvedValue(textResponse(feedXml));
    const feed = await callToolJson(mcp, 'rssfeedsgetfeed', { url: 'https://unicorn.example.com/rss' });
    expect(fetchMock).toHaveBeenCalledWith('https://unicorn.example.com/rss');
    expect(config.proxy.fetchFor).toHaveBeenCalledWith('rss');
    expect(feed.title).toBe('Unicorn News');
    expect(feed.items.map(i => i.title)).toEqual(['Rainbow spotted', 'Glitter shortage']);
    expect(feed.items[0].link).toBe('https://unicorn.example.com/1');
  });

  it("reports HTTP errors with their status", async () => {
    const { mcp, fetchMock } = await setup({ rss: { feeds } });
    fetchMock.mockResolvedValue(textResponse('<html>Not found</html>', 404));
    expect(await callTool(mcp, 'rssfeedsgetfeed', { url: 'https://unicorn.example.com/missing' }))
      .toBe('Loading feed https://unicorn.example.com/missing failed: HTTP 404');
  });

  it("returns a parser error when a successful response is not a feed", async () => {
    const { mcp, fetchMock } = await setup({ rss: { feeds } });
    fetchMock.mockResolvedValue(textResponse('<html>just a page</html>'));
    const text = await callTool(mcp, 'rssfeedsgetfeed', { url: 'https://unicorn.example.com/page' });
    expect(() => JSON.parse(text)).toThrow();
    expect(text.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------------------------
// Live connection test against the real service (see test/helpers/connectionProbe.ts).
// Skipped without the needed settings in secrets.json; in its own block so names do not clash.
// ---------------------------------------------------------------------------------------------
{
  // Connection test for mods/rss.ts - probes every feed configured in rss.feeds (secrets.json or config.json) 🦄
  const config = loadTestConfig();
  const feeds: { id?: string; name?: string; url: string }[] = (config.secrets?.rss ?? config.rss)?.feeds ?? [];

  defineConnectionSuite({
    title: "RSS connection",
    module: 'rss',
    config,
    skipReason: !feeds.length ? 'no rss.feeds configured' : null,
    targets: feeds.map(feed => ({ label: feed.name ?? feed.id ?? feed.url, baseUrl: feed.url })),
  });
}
