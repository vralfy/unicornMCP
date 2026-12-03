# Jira module 🎫

[← Modules](README.md) · Source: [mods/jira.ts](../../mods/jira.ts) · Tests: [test/jira.test.ts](../../test/jira.test.ts)

Every mission in Rainbow City needs a ticket, and so does every task in your team! This stable reads Jira (Server/Data Center or Cloud) through [jira-client](https://www.npmjs.com/package/jira-client), with REST API v2 by default.

## Configuration

`secrets.json` (required):

```json
"jira": {
  "server": {
    "protocol": "https",
    "host": "jira.company.com/jira",
    "username": "user",
    "password": "password or API token",
    "apiVersion": 2,
    "strictSSL": true
  }
}
```

`server` goes to jira-client just as it is, so all of its options work (e.g. `bearer` for a personal access token). `host` may contain a context path.

`config.json` or `secrets.json` (optional):

```json
"jira": { "teamBoardId": "1234" }
```

Proxy: requests follow the [bridge rules](../proxy.md) for module `jira`.

## Tools

| Tool | Arguments | Result |
| --- | --- | --- |
| `jirauser` | – | Current user |
| `jiraproject` | `projectId` | Project |
| `jiraticket` | `ticketId` | Issue plus `url`; the whole family tree (sub-task → story → epic) is resolved into `parent` |
| `jiratickethistory` | `ticketId` | Changelog |
| `jiraboard` | `boardId` | Agile board |
| `jiralatestsprint` | `boardId` | Last sprint of the board |
| `jirasprintissues` | `boardId`, `sprintId` | Issues of a sprint |
| `jiratransitions` | `ticketId` | Status transitions currently possible |
| `jiracomments` | `ticketId` | Comments |
| `jiraworklogs` | `ticketId` | Logged work |
| `jirasearch` | `jql` | JQL search, e.g. `assignee = currentUser() AND resolution = Unresolved ORDER BY priority DESC` |
| `jirateambacklog` | see below | Compact team backlog |

Every tool also exists as a resource, e.g. `jira://ticket/{ticketId}`.

## Team backlog

`jirateambacklog` shows the backlog just like Jira's backlog view: issues of planned (future) sprints first, then the backlog itself, each in rank order. Every issue is brushed down to the essentials: `key`, `summary`, `type`, `status`, `priority`, `assignee`, `labels`, `fixVersions`, `sprint` (null = backlog) and `url`.

| Argument | Default | Meaning |
| --- | --- | --- |
| `boardId` | `jira.teamBoardId` | Board to read |
| `assigned` | `false` | Also list issues that already have an assignee |
| `tags` | – | Jira labels; all given labels must be set |
| `jql` | – | Additional JQL filter |
| `maxResults` | `50` (max 200) | Limit for the combined list |
| `includeSubtasks` | `false` | Also list sub-tasks |
| `includeFutureSprints` | `true` | `false` = only the backlog itself |

The answer also contains `total`, `shown`, `backlogTotal` and the list of `futureSprints`.

Resources: `jira://teambacklog` (only with `teamBoardId`) and `jira://teambacklogofboard/{boardId}`.
