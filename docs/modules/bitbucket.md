# Bitbucket module 🪣

[← Modules](README.md) · Source: [mods/bitbucket.ts](../../mods/bitbucket.ts) · Tests: [test/bitbucket.test.ts](../../test/bitbucket.test.ts)

A little bucket full of repositories! This stable reads Bitbucket through the [bitbucket](https://www.npmjs.com/package/bitbucket) client.

## Configuration

`secrets.json` (required):

```json
"bitbucket": {
  "server": {
    "baseUrl": "https://git.company.com",
    "auth": { "username": "user", "password": "password or app password" }
  }
}
```

`server` is handed to the client. The request timeout defaults to 20 and can be changed with `server.request.timeout`.

`config.json` (optional):

```json
"bitbucket": { "workspace": "my-workspace" }
```

| `bitbucket.workspace` | Effect |
| --- | --- |
| not set | Every tool takes a `workspace` argument; `bitbucketworkspaces` is available |
| set (or `null`) | The workspace is fixed; the argument and the workspaces tool are hidden |

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `bitbucketworkspaces` | – | Workspaces (only without a fixed workspace) |
| `bitbucketproject` | `workspace?`, `project_key` | Project |
| `bitbucketbranches` | `workspace?`, `repo_slug` | Branches of a repository |

Every tool also exists as a resource.
