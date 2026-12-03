import * as fs from "fs";
import * as dns from "dns";
import { Agent, ProxyAgent, fetch as undiciFetch } from "undici";
import { createProxyRouting } from "../../mods/proxy";

// Shared connection diagnostics for the module connection tests 🦄
//
// Every target is probed on every route (direct / via proxy) with every auth variant, all in parallel.
// The single probes never fail on their own - they only record what happened. The suite fails when the
// route the module is configured to use (useProxy / noProxy, see mods/proxy.ts) has no working combination,
// and then hints at the useProxy setting if the other route works.

export const TIMEOUT_MS = 15000;

export type Auth = { name: string; headers: Record<string, string> };
export type Target = {
  label: string;
  baseUrl: string;
  path?: string;
  // Auth variants to try; without auths a plain request has to return 2xx
  auths?: Auth[];
  // Optional body check for authenticated probes, for APIs that answer 2xx even with bad credentials.
  // Returns a problem description, or null when the body is fine.
  check?: (body: string) => string | null;
};
type Outcome = { label: string; ok: boolean; detail: string; route?: string; target?: string };

export const loadTestConfig = (): any => {
  const read = (file: string) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : {});
  return { ...read('config.json'), secrets: read('secrets.json') };
};

export const basicAuth = (name: string, username?: string, password?: string): Auth[] =>
  username && password ? [{ name, headers: { Authorization: 'Basic ' + Buffer.from(username + ':' + password).toString('base64') } }] : [];

export const bearerAuth = (name: string, token?: string): Auth[] =>
  token ? [{ name, headers: { Authorization: 'Bearer ' + token } }] : [];

export const headerAuth = (name: string, header: string, value?: string): Auth[] =>
  value ? [{ name, headers: { [header]: value } }] : [];

const describeError = (e: any) => {
  if (e?.name === 'AbortError' || e?.name === 'TimeoutError') return `timeout after ${TIMEOUT_MS / 1000}s`;
  const cause = e?.cause;
  return [e?.message, cause?.code, cause?.message].filter(Boolean).join(' | ');
};

const isPrivateIp = (ip: string) => /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const join = (base: string, path = '') => base.replace(/\/+$/, '') + path;

export const defineConnectionSuite = (opts: {
  title: string;
  module: string;
  config: any;
  // When this returns a reason the suite is skipped (e.g. no credentials in secrets.json)
  skipReason?: string | null;
  targets: Target[];
}) => {
  const { title, module, config, targets } = opts;
  // SKIP_CONNECTION_TESTS=1 runs only the unit tests (fast, no network)
  const skipReason = process.env['SKIP_CONNECTION_TESTS'] ? 'SKIP_CONNECTION_TESTS is set' : opts.skipReason;
  if (skipReason || !targets.length) {
    describe.skip(`${title} (${skipReason ?? 'nothing to test'})`, () => { it('skipped', () => undefined); });
    return;
  }

  describe(title, () => {
    const routing = createProxyRouting(config);
    const proxyUri: string | undefined = config.secrets?.proxy?.https ?? config.secrets?.proxy?.http;
    const routes: { name: string; useProxy: boolean; dispatcher: Agent | ProxyAgent }[] = [
      { name: 'direct', useProxy: false, dispatcher: new Agent({ connect: { rejectUnauthorized: false } }) },
      ...(proxyUri ? [{
        name: 'via proxy',
        useProxy: true,
        dispatcher: new ProxyAgent({ uri: proxyUri, connect: { rejectUnauthorized: false }, requestTls: { rejectUnauthorized: false } }),
      }] : []),
    ];

    // Public targets follow all redirects like the modules' fetch does.
    // API targets follow one redirect manually, keeping the auth headers, so a moved base URL gets reported.
    const request = async (dispatcher, target: Target, headers: Record<string, string>) => {
      const call = async (url: string, redirect: 'manual' | 'follow' = 'manual') => {
        const response = await undiciFetch(url, {
          dispatcher,
          headers: { Accept: 'application/json, text/html;q=0.9, */*;q=0.8', ...headers },
          signal: AbortSignal.timeout(TIMEOUT_MS),
          redirect,
        });
        return { status: response.status, text: await response.text(), location: response.headers.get('location'), finalUrl: response.url, redirected: response.redirected };
      };
      const url = join(target.baseUrl, target.path);
      if (!target.auths?.length) {
        const res = await call(url, 'follow');
        return { ...res, redirectedTo: res.redirected ? res.finalUrl : null };
      }
      const first = await call(url);
      if (!first.location) return { ...first, redirectedTo: null as string | null };
      let next = new URL(first.location, url).toString();
      // A moved API usually redirects to its new base URL only, so keep the API path
      if (target.path && !new URL(next).pathname.endsWith(target.path.split('?')[0])) next = join(next, target.path);
      try {
        return { ...(await call(next)), redirectedTo: next };
      } catch (e: any) {
        throw new Error(`${describeError(e)} [redirected to ${next}]`);
      }
    };

    type Probe = { key: string; target: Target; route: typeof routes[number]; auth: Auth | null; anyStatus: boolean };
    const probes: Probe[] = targets.flatMap(target => routes.flatMap(route => {
      const auths = target.auths ?? [];
      return auths.length
        ? [
          { key: `${target.label} | ${route.name} | reach`, target, route, auth: null, anyStatus: true },
          ...auths.map(auth => ({ key: `${target.label} | ${route.name} + ${auth.name}`, target, route, auth, anyStatus: false })),
        ]
        : [{ key: `${target.label} | ${route.name}`, target, route, auth: null, anyStatus: false }];
    }));

    const outcomes: Outcome[] = [];
    const results = new Map<string, Promise<Outcome>>();
    const dnsResults = new Map<string, Promise<Outcome>>();

    const runProbe = async (probe: Probe): Promise<Outcome> => {
      const base = { label: probe.key, route: probe.route.name, target: probe.target.label };
      try {
        const res = await request(probe.route.dispatcher, probe.target, probe.auth?.headers ?? {});
        const redirectNote = res.redirectedTo ? ` [redirects to ${res.redirectedTo}${probe.target.auths?.length ? ' - update the base URL' : ''}]` : '';
        if (probe.anyStatus) return { ...base, ok: true, detail: `HTTP ${res.status}${redirectNote}` };
        // For APIs a redirect means the configured base URL is outdated, so it does not count as working
        const statusOk = res.status >= 200 && res.status < 300 && !(res.redirectedTo && probe.target.auths?.length);
        const problem = statusOk && probe.auth && probe.target.check ? probe.target.check(res.text) : null;
        const ok = statusOk && !problem;
        const body = ok ? '' : ' ' + (problem ?? res.text.slice(0, 120).replace(/\s+/g, ' '));
        return { ...base, ok, detail: `HTTP ${res.status}${body}${redirectNote}` };
      } catch (e: any) {
        return { ...base, ok: false, detail: describeError(e) };
      }
    };

    beforeAll(() => {
      // Start everything at once, the tests below only collect the results
      for (const host of new Set(targets.map(t => new URL(t.baseUrl).hostname))) {
        dnsResults.set(host, dns.promises.lookup(host, { all: true })
          .then(addresses => {
            const list = addresses.map(a => a.address);
            return { label: `DNS ${host}`, ok: true, detail: `${list.join(', ')} (${list.some(isPrivateIp) ? 'internal' : 'public'})` };
          })
          .catch(e => ({ label: `DNS ${host}`, ok: false, detail: describeError(e) })));
      }
      probes.forEach(probe => results.set(probe.key, runProbe(probe)));
    });

    afterAll(async () => {
      console.error(`\n${title} - connection summary:\n` + outcomes.map(o => `  ${o.ok ? 'OK  ' : 'FAIL'} ${o.label}: ${o.detail}`).join('\n'));
      await Promise.all(routes.map(r => r.dispatcher.destroy().catch(() => undefined)));
    }, TIMEOUT_MS);

    for (const host of new Set(targets.map(t => new URL(t.baseUrl).hostname))) {
      it(`probes DNS of ${host}`, async () => { outcomes.push(await dnsResults.get(host)!); }, TIMEOUT_MS * 2 + 5000);
    }

    probes.forEach(probe => {
      it(`probes ${probe.key}`, async () => { outcomes.push(await results.get(probe.key)!); }, TIMEOUT_MS * 2 + 5000);
    });

    it(`should work on the route configured for module "${module}"`, async () => {
      // Uses the probe results directly, so it also works when only this test is selected
      const all = await Promise.all(results.values());
      const problems: string[] = [];
      for (const target of targets) {
        const url = join(target.baseUrl, target.path);
        const configured = routing.useProxyFor(module, url) ? 'via proxy' : 'direct';
        const working = (route: string) => all.filter(o => o.ok && o.target === target.label && o.route === route && !o.label.endsWith('| reach'));
        if (working(configured).length) continue;
        const other = routes.find(r => r.name !== configured && working(r.name).length);
        problems.push(`${target.label}: nothing works on the configured route (${configured})`
          + (other ? ` - but ${other.name} works, set "useProxy": ${other.useProxy} for module "${module}"` : ''));
      }
      if (problems.length) {
        throw new Error(problems.join('\n') + '\n\n' + all.map(o => `${o.ok ? 'OK  ' : 'FAIL'} ${o.label}: ${o.detail}`).join('\n'));
      }
    }, TIMEOUT_MS * 2 + 5000);
  });
};
