import z from "zod";
import { registerMCPResource, registerMCPTool } from "./abstract.ts";

// SonarQube module 🦄🔍
// Reads code quality data (quality gates, measures, issues, security hotspots, rules) through the SonarQube Web API.
// Auth: a user token is sent as Basic "<token>:" which every SonarQube version (and SonarCloud) accepts,
// alternatively username/password as plain Basic auth.

export const mcpSonarqube = {
  register: (config, mcp, express) => new Promise((resolve, reject) => {
    try {
      const pluginName = 'Sonarqube';
      const serverConfig = config.secrets?.sonarqube?.server;
      if (!serverConfig?.host) {
        reject(new Error("No Sonarqube configuration found"));
        return;
      }

      const host = String(serverConfig.host).replace(/\/+$/, '');
      const authHeader = serverConfig.token
        ? 'Basic ' + Buffer.from(serverConfig.token + ':').toString('base64')
        : (serverConfig.username ? 'Basic ' + Buffer.from(serverConfig.username + ':' + (serverConfig.password ?? '')).toString('base64') : null);

      const pageSize = 100;
      // Sensible defaults for a quick health check of a project 🌈
      const defaultMetricKeys = [
        'alert_status', 'bugs', 'vulnerabilities', 'security_hotspots', 'code_smells',
        'coverage', 'duplicated_lines_density', 'ncloc', 'sqale_rating', 'reliability_rating', 'security_rating',
        'new_bugs', 'new_vulnerabilities', 'new_code_smells', 'new_coverage', 'new_duplicated_lines_density',
      ];

      // Drops undefined values so they don't end up as "undefined" in the query string
      const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
      // Branch / pull request selection shared by most tools
      const scope = (args) => ({ branch: args.branch, pullRequest: args.pullRequest });

      const callbacks = {};

      callbacks['fetch'] = async (path, args = {}) => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
          config.error('🌈 Fetch timeout! Aborting magical request...');
          controller.abort();
        }, 20000); // 20 second timeout
        const query = new URLSearchParams(clean(args) as Record<string, string>).toString();
        const url = host + '/api/' + path + (query ? '?' + query : '');
        const opt = {
          headers: {
            Accept: 'application/json',
            ...(authHeader ? { Authorization: authHeader } : {}),
          },
          signal: controller.signal,
        };

        try {
          const response = await config.proxy.fetchFor('sonarqube')(url, opt);
          // Report HTTP errors (e.g. 401 invalid token, 404 unknown project) instead of returning the error body as data
          if (!response.ok) {
            const body = await response.text();
            throw new Error(`SonarQube HTTP ${response.status} for ${host}/api/${path}: ${body.slice(0, 300)}`);
          }
          return await response.json();
        } finally {
          // Also on errors, otherwise the timer keeps running and aborts nothing
          clearTimeout(timeoutId);
        }
      };

      callbacks['projects'] = async (args) => {
        // components/search only needs "Browse" permission, unlike projects/search (admin only)
        const result = await callbacks['fetch']('components/search', { qualifiers: 'TRK', q: args.search, ps: pageSize });
        return {
          total: result.paging?.total,
          projects: (result.components ?? []).map(c => ({ key: c.key, name: c.name })),
        };
      };

      callbacks['qualitygate'] = async (args) => {
        const result = await callbacks['fetch']('qualitygates/project_status', { projectKey: args.projectKey, ...scope(args) });
        return result.projectStatus ?? result;
      };

      callbacks['measures'] = async (args) => {
        const metricKeys = args.metricKeys || defaultMetricKeys.join(',');
        const result = await callbacks['fetch']('measures/component', { component: args.projectKey, metricKeys, ...scope(args) });
        // Flatten to { metric: value } - new code metrics carry their value in "period"
        const measures = Object.fromEntries((result.component?.measures ?? []).map(m => [m.metric, m.value ?? m.period?.value ?? m.periods?.[0]?.value]));
        return { project: result.component?.key ?? args.projectKey, measures };
      };

      callbacks['issues'] = async (args) => {
        const result = await callbacks['fetch']('issues/search', {
          componentKeys: args.projectKey,
          ...scope(args),
          resolved: String(args.resolved) === 'true' ? 'true' : 'false',
          severities: args.severities,
          types: args.types,
          inNewCodePeriod: String(args.newCodeOnly) === 'true' ? 'true' : undefined,
          ps: pageSize,
        });
        // Keep big answers small and tidy: only the fields that matter for fixing an issue
        return {
          total: result.paging?.total ?? result.total,
          shown: (result.issues ?? []).length,
          issues: (result.issues ?? []).map(i => ({
            key: i.key,
            rule: i.rule,
            severity: i.severity,
            type: i.type,
            file: String(i.component ?? '').replace(/^[^:]*:/, ''),
            line: i.line,
            message: i.message,
            status: i.status,
            effort: i.effort,
          })),
        };
      };

      callbacks['hotspots'] = async (args) => {
        const result = await callbacks['fetch']('hotspots/search', {
          projectKey: args.projectKey,
          ...scope(args),
          status: args.status ?? 'TO_REVIEW',
          ps: pageSize,
        });
        return {
          total: result.paging?.total,
          hotspots: (result.hotspots ?? []).map(h => ({
            key: h.key,
            rule: h.ruleKey,
            category: h.securityCategory,
            probability: h.vulnerabilityProbability,
            file: String(h.component ?? '').replace(/^[^:]*:/, ''),
            line: h.line,
            message: h.message,
            status: h.status,
          })),
        };
      };

      callbacks['rule'] = async (args) => {
        const result = await callbacks['fetch']('rules/show', { key: args.ruleKey });
        return result.rule ?? result;
      };

      const branchArgs = {
        branch: z.string().describe('Branch name; defaults to the main branch').optional(),
        pullRequest: z.string().describe('Pull request ID').optional(),
      };
      const projectKey = z.string().describe('Project key, e.g. "my-group:my-project"');

      [
        { name: 'projects', description: "Lists SonarQube projects visible to me", args: { search: z.string().describe('Search in project name or key').optional() } },
        { name: 'qualitygate', description: "Retrieves the quality gate status (passed/failed incl. failing conditions) of a project, branch or pull request", args: { projectKey, ...branchArgs } },
        { name: 'measures', description: "Retrieves metrics of a project like coverage, bugs, code smells, duplications and ratings", args: { projectKey, ...branchArgs, metricKeys: z.string().describe('Comma-separated metric keys; defaults to a standard overview').optional() } },
        { name: 'issues', description: "Lists issues (bugs, vulnerabilities, code smells) of a project, max. 100", args: {
          projectKey, ...branchArgs,
          severities: z.string().describe('Comma-separated: BLOCKER,CRITICAL,MAJOR,MINOR,INFO').optional(),
          types: z.string().describe('Comma-separated: BUG,VULNERABILITY,CODE_SMELL').optional(),
          resolved: z.boolean().describe('true = only resolved issues; defaults to unresolved').optional(),
          newCodeOnly: z.boolean().describe('Only issues in the new code period').optional(),
        } },
        { name: 'hotspots', description: "Lists security hotspots of a project, max. 100", args: { projectKey, ...branchArgs, status: z.enum(['TO_REVIEW', 'REVIEWED']).describe('Defaults to TO_REVIEW').optional() } },
        { name: 'rule', description: "Retrieves the description of a rule, e.g. to understand how to fix an issue", args: { ruleKey: z.string().describe('Rule key, e.g. "typescript:S1854"') } },
      ].forEach(item => {
        registerMCPResource(config, mcp, callbacks, pluginName, item);
        registerMCPTool(config, mcp, callbacks, pluginName, item);
      });

      resolve(null);
    } catch (error) {
      reject(error);
    }
  })
};
