# GitLab module

[← Modules](README.md) · Source: [mods/gitlab.ts](../../mods/gitlab.ts) · Tests: [test/gitlab.test.ts](../../test/gitlab.test.ts)

Read access to GitLab through the REST API v4.

## Configuration

`secrets.json` (required):

```json
"gitlab": {
  "server": {
    "host": "https://gitlab.company.com",
    "token": "<personal access token with read_api>"
  }
}
```

The token is sent as `PRIVATE-TOKEN` header. Requests time out after 20 s. HTTP errors (e.g. 401 for an invalid token, 404 for an unknown project) are reported as errors including the start of the response body.

`config.json` (optional):

```json
"gitlab": { "useGitBeaker": true }
```

With `useGitBeaker` the tools `users`, `pipelines` and `projects` use the [gitbeaker](https://github.com/jdalrymple/gitbeaker) client instead of plain fetch. The rest of `server` (`oauthToken`, `jobToken`, …) is passed to gitbeaker.

## Tools

`projectId` is a numeric ID or a path like `group/project`.

| Tool | Arguments | Result |
| --- | --- | --- |
| `gitlabusers` | – | Users |
| `gitlabprojects` | `search?` | Projects |
| `gitlabpipelines` | `projectId`, `ref?`, `status?` | Pipelines of a project |
| `gitlabpipelinejobs` | `projectId`, `pipelineId` | Jobs of a pipeline with status |
| `gitlabjoblog` | `projectId`, `jobId` | Job log, last 30,000 characters |
| `gitlabmergerequests` | `scope?` (`assigned_to_me`), `state?` (`opened`), `search?` | Merge requests across all projects |
| `gitlabmergerequest` | `projectId`, `mergeRequestIid` | A single MR (`iid` = the number after `!`) |
| `gitlabmergerequestdiffs` | `projectId`, `mergeRequestIid` | File diffs |
| `gitlabmergerequestnotes` | `projectId`, `mergeRequestIid` | Comments and discussion |
| `gitlabfile` | `projectId`, `filePath`, `ref?` | Raw file content (default branch if no `ref`) |

Every tool also exists as a resource, e.g. `gitlab://mergerequest/{projectId}/{mergeRequestIid}`.
