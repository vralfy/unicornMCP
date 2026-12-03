import { createProxyRouting } from "../mods/proxy";

describe("createProxyRouting", () => {
  const proxy = { http: 'http://proxy:8080', https: 'http://proxy-s:8080', noProxy: ['localhost', '.internal.de', 'company.de'] };

  describe("without a configured proxy", () => {
    const routing = createProxyRouting({ secrets: {}, rss: { useProxy: true } });

    it("always goes direct, even with useProxy: true", () => {
      expect(routing.useProxyFor('rss', 'https://example.com')).toBe(false);
      expect(routing.uriFor('rss', 'https://example.com')).toBeNull();
    });
  });

  describe("noProxy matching", () => {
    const routing = createProxyRouting({ secrets: { proxy } });

    it.each([
      ['https://localhost:3000/x', true],
      ['https://company.de', true],
      ['https://jira.rz.company.de/jira', true],
      ['https://git.internal.de', true],
      ['https://internal.de', true],
      ['https://notcompany.de', false],
      ['https://company.de.evil.com', false],
      ['https://example.com', false],
      ['not a url', false],
    ])("%s -> matches noProxy: %s", (url, expected) => {
      expect(routing.matchesNoProxy(url)).toBe(expected);
    });

    it("uses the proxy unless the host matches noProxy", () => {
      expect(routing.useProxyFor('gitlab', 'https://gitlab.company.de')).toBe(false);
      expect(routing.useProxyFor('confluence', 'https://site.atlassian.net/wiki')).toBe(true);
    });

    it("uses the proxy when the URL is unknown", () => {
      expect(routing.useProxyFor('jira')).toBe(true);
    });

    it("prefers the https proxy URI", () => {
      expect(routing.uriFor('confluence', 'https://site.atlassian.net')).toBe('http://proxy-s:8080');
    });
  });

  describe("useProxy settings", () => {
    it("lets an explicit setting win over noProxy", () => {
      const routing = createProxyRouting({ secrets: { proxy, gitlab: { useProxy: true }, google: { useProxy: false } } });
      expect(routing.useProxyFor('gitlab', 'https://gitlab.company.de')).toBe(true);
      expect(routing.useProxyFor('google', 'https://google.com')).toBe(false);
    });

    it("reads secrets <module>.useProxy, then <module>.server.useProxy, then config.json <module>.useProxy", () => {
      const routing = createProxyRouting({
        secrets: { proxy, jira: { useProxy: false, server: { useProxy: true } }, confluence: { server: { useProxy: false } } },
        jira: { useProxy: true },
        confluence: { useProxy: true },
        rss: { useProxy: false },
      });
      expect(routing.moduleSetting('jira')).toBe(false);
      expect(routing.moduleSetting('confluence')).toBe(false);
      expect(routing.moduleSetting('rss')).toBe(false);
      expect(routing.moduleSetting('weather')).toBeUndefined();
    });

    it("ignores non-boolean values and is case-insensitive for module names", () => {
      const routing = createProxyRouting({ secrets: { proxy }, rss: { useProxy: 'yes' }, gitlab: { useProxy: false } });
      expect(routing.moduleSetting('rss')).toBeUndefined();
      expect(routing.moduleSetting('GitLab')).toBe(false);
    });
  });
});
