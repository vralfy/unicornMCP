# SonarQube module 🔍

[← Modules](README.md) · Source: [mods/sonarqube.ts](../../mods/sonarqube.ts) · Tests: [test/sonarqube.test.ts](../../test/sonarqube.test.ts)

The sparkle inspector of Rainbow City! This stable reads SonarQube through its Web API: quality gates, metrics, issues, security hotspots and rule descriptions. Perfect to find out why a pipeline turned red. 🌈

## Configuration

`secrets.json` (required):

```json
"sonarqube": {
  "server": {
    "host": "https://sonarqube.company.com",
    "token": "<user token>"
  }
}
```

The token is sent as Basic auth with the token as username and an empty password. Every SonarQube version and SonarCloud accept that. Without a token, `username` and `password` are used as plain Basic auth. Requests give up after 20 s. HTTP errors (e.g. 401 for a wrong token, 404 for an unknown project) come back as errors, including the beginning of the response body.

## Tools

`projectKey` is the SonarQube project key, e.g. `my-group:my-project`. Most tools take `branch?` or `pullRequest?`; without them the main branch is used.

| Tool | Arguments | Result |
| --- | --- | --- |
| `sonarqubeprojects` | `search?` | Projects (key and name) |
| `sonarqubequalitygate` | `projectKey`, `branch?`, `pullRequest?` | Quality gate status with its conditions |
| `sonarqubemeasures` | `projectKey`, `branch?`, `pullRequest?`, `metricKeys?` | Metrics as `{ metric: value }`; default: bugs, vulnerabilities, code smells, coverage, duplications, ratings and their `new_*` variants |
| `sonarqubeissues` | `projectKey`, `branch?`, `pullRequest?`, `severities?`, `types?`, `resolved?`, `newCodeOnly?` | Up to 100 unresolved issues in a compact form (rule, severity, file, line, message) plus the total |
| `sonarqubehotspots` | `projectKey`, `branch?`, `pullRequest?`, `status?` (`TO_REVIEW`) | Up to 100 security hotspots |
| `sonarquberule` | `ruleKey` | Rule description, e.g. to learn how to fix an issue |

Every tool also exists as a resource, e.g. `sonarqube://qualitygate/{projectKey}/{branch}/{pullRequest}`.
