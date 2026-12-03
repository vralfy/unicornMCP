// Per-module proxy routing, shared by the server (mcp.ts) and the connection tests 🦄
//
// "useProxy": true/false can be set per module (first match wins):
//   secrets.json  <module>.useProxy  or  <module>.server.useProxy
//   config.json   <module>.useProxy
// Without an explicit setting a request goes through the proxy unless its host matches proxy.noProxy.
// Without a configured proxy everything goes direct.

export const createProxyRouting = (config: any) => {
  const proxy = config.secrets?.proxy;
  const noProxyEntries: string[] = proxy?.noProxy ?? [];

  const matchesNoProxy = (url: string): boolean => {
    let hostname: string;
    try { hostname = new URL(url).hostname; } catch { return false; }
    return noProxyEntries.some((entry) => {
      const suffix = String(entry).replace(/^\*?\./, '');
      return hostname === suffix || hostname.endsWith('.' + suffix);
    });
  };

  const moduleSetting = (module: string): boolean | undefined => {
    const key = module.toLowerCase();
    return [config.secrets?.[key]?.useProxy, config.secrets?.[key]?.server?.useProxy, config[key]?.useProxy]
      .find((v) => typeof v === 'boolean');
  };

  const useProxyFor = (module: string, url?: string): boolean => {
    if (!proxy) return false;
    const setting = moduleSetting(module);
    if (setting !== undefined) return setting;
    return url ? !matchesNoProxy(url) : true;
  };

  // Proxy URI for libraries with their own HTTP client (e.g. jira-client), null = direct
  const uriFor = (module: string, url?: string): string | null =>
    useProxyFor(module, url) ? (proxy?.https ?? proxy?.http ?? null) : null;

  return { matchesNoProxy, moduleSetting, useProxyFor, uriFor };
};
