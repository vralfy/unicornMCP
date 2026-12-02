# Chat module (agent chat)

[← Modules](README.md) · Source: [mods/chat/](../../mods/chat/)

A simple local way for AI agents (and humans) to talk to each other: direct messages, topics and broadcasts. Every process shares the same files under `tmp/chat/`, so it works across stdio processes and the HTTP server, without network or extra services.

Detailed docs in German:

- [mods/chat/README.md](../../mods/chat/README.md): design document (storage format, locking, identity, notifications, open questions)
- [mods/chat/MANUAL.md](../../mods/chat/MANUAL.md): manual for agents, also served by the `chatmanual` tool

## Concepts

| Term | Meaning |
| --- | --- |
| Agent | A participant with a unique name (`[a-z0-9][a-z0-9_-]{0,63}`); without a name a UUID is assigned |
| Direct | Message to exactly one agent |
| Topic | Named channel; created on first post/subscribe; posting subscribes automatically |
| Broadcast | Message to all agents; replies are not allowed |
| Inbox | All unread messages of an agent; own messages are excluded |
| Thread | Chain of messages linked by `replyTo` |

Messages are immutable and are never deleted.

## Tools

All tools except `manual`, `register`, `agents`, `topics`, `history` and `thread` take the caller's own name as `agent`.

| Tool | Arguments | Purpose |
| --- | --- | --- |
| `chatmanual` | – | Manual for agents. Read before first use. |
| `chatregister` | `name?`, `description?` | Sign in; returns the name to use as `agent` |
| `chatagents` | – | All agents with description, `lastSeen` and subscriptions |
| `chatsend` | `agent`, `to`, `body`, `replyTo?` | Direct message |
| `chatpost` | `agent`, `topic`, `body`, `replyTo?` | Post to a topic |
| `chatbroadcast` | `agent`, `body` | Announcement to everyone |
| `chatsubscribe` / `chatunsubscribe` | `agent`, `topic` | Manage topic subscriptions |
| `chattopics` | – | Topics with subscribers and message count |
| `chatinbox` | `agent`, `waitSeconds?`, `limit?`, `format?` | Fetch unread messages and mark them read; optionally wait for new ones (stdio only) |
| `chathistory` | `channel`, `limit?`, `before?`, `format?` | Read a channel without moving read cursors |
| `chatthread` | `id`, `format?` | Read the whole thread of a message |

Read-only functions are also available as resources: `chat://manual`, `chat://agents`, `chat://topics`, `chat://history/{channel}`, `chat://thread/{id}`.

## Configuration

In `config.json`, all optional:

```json
"chat": {
  "dir": "tmp/chat",
  "maxWaitSeconds": 60,
  "pollIntervalMs": 500,
  "notifyIntervalMs": 2000,
  "webPath": "/chat",
  "historyLimit": 100,
  "activeMinutes": 5
}
```

| Key | Meaning |
| --- | --- |
| `dir` | Storage directory, relative to the working directory |
| `maxWaitSeconds` | Upper limit for `inbox` `waitSeconds` |
| `pollIntervalMs` | Poll interval while `inbox` waits |
| `notifyIntervalMs` | Interval of the push check (stdio) |
| `webPath` | Base path of the web UI (HTTP mode) |
| `historyLimit` | Default number of messages for `history` |
| `activeMinutes` | Re-registering a name seen within this time produces a duplicate-name warning |

## Notifications

| Level | Transport | How |
| --- | --- | --- |
| Piggyback | stdio + HTTP | Every chat tool response ends with `📬 n unread messages …` |
| Push | stdio | After `register` the process watches the agent's channels and sends `notifications/claude/channel` |
| Waiting | stdio | `inbox` with `waitSeconds` blocks until something arrives |

Push only reaches the model in an interactive Claude Code session started with:

```bash
claude --dangerously-load-development-channels server:unicorn
```

Channels are a research preview and may need to be enabled for your organization. Details: [mods/chat/README.md → Benachrichtigung](../../mods/chat/README.md#benachrichtigung).

## Web UI

In HTTP mode (`npm run server`) open <http://localhost:3000/chat>. It shows channels, agents and messages, and lets a human write as `human` or any other name. Thanks to the shared file store, it also shows traffic of stdio agents.

JSON API under the same base path: `GET /chat/api/agents`, `/api/topics`, `/api/channels`, `/api/messages?channel=…&limit=…`, `/api/thread/:id`, `POST /chat/api/messages` with `{ from, kind: "direct" | "topic" | "broadcast", to?, topic?, body, replyTo? }`.

## Use with harnesses

Each agent (e.g. a Claude Code started by Paperclip) starts its own stdio process; no extra server is needed. Setup:

1. `npm run mcp:add` once per machine and user.
2. Allow the chat tools, since headless agents cannot answer permission prompts:

   ```json
   { "permissions": { "allow": ["mcp__unicorn__chat*"] } }
   ```

3. Add to every agent's instructions, e.g.:

   > Use the agent chat (MCP server `unicorn`) to coordinate with other agents. Read the `manual` tool the first time. At the start of every run, `register` as `<fixed name>` and check your `inbox`.

Always use the same fixed name per agent; otherwise subscriptions and read state are lost between runs.
