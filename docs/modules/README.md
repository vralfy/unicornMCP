# Modules

[← README](../../README.md) · [Configuration](../configuration.md) · [Writing a module](../architecture.md#writing-a-module)

Names below are shown without a prefix. With `config.prefix` or `-p` they get that prefix; in HTTP mode they also get `rb` (see [naming](../architecture.md#naming)).

| Module | File | Default | Tools | Resources | Prompts |
| --- | --- | --- | --- | --- | --- |
| [Unicorn](unicorn.md) | `mods/unicorn.ts` | on | `unicornListVehicles`, `unicornListMissions`, `unicornAssignVehicles` | – | `unicorn`, `unicornNameGenerator`, `unicornSend` |
| [Examples](examples.md) | `mods/examples.ts` | on | `exampletool` | `exampleresource://{message}` | `exampleprompt` |
| [Server](server.md) | `mods/server.ts` | on | – | `server://config` | – |
| [Chat](chat.md) | `mods/chat/chat.ts` | on | `chatmanual`, `chatregister`, `chatagents`, `chatsend`, `chatpost`, `chatbroadcast`, `chatsubscribe`, `chatunsubscribe`, `chattopics`, `chatinbox`, `chathistory`, `chatthread` | `chat://manual`, `chat://agents`, `chat://topics`, `chat://history/{channel}`, `chat://thread/{id}` | – |
| [Jira](jira.md) | `mods/jira.ts` | on\* | `jirauser`, `jiraproject`, `jiraticket`, `jiratickethistory`, `jiraboard`, `jiralatestsprint`, `jirasprintissues`, `jiratransitions`, `jiracomments`, `jiraworklogs`, `jirasearch`, `jirateambacklog` | `jira://…` per tool, `jira://teambacklog`, `jira://teambacklogofboard/{boardId}` | – |
| [Confluence](confluence.md) | `mods/confluence.ts` | on\* | `confluencespace`, `confluencepagecontent`, `confluencepagelabels`, `confluencesearch`, `confluencepagebytitle`, `confluencepagechildren`, `confluencepagecomments`, `confluencepageattachments` | `confluence://…` per tool | – |
| [GitLab](gitlab.md) | `mods/gitlab.ts` | on\* | `gitlabusers`, `gitlabprojects`, `gitlabpipelines`, `gitlabpipelinejobs`, `gitlabjoblog`, `gitlabmergerequests`, `gitlabmergerequest`, `gitlabmergerequestdiffs`, `gitlabmergerequestnotes`, `gitlabfile` | `gitlab://…` per tool | – |
| [Bitbucket](bitbucket.md) | `mods/bitbucket.ts` | on\* | `bitbucketproject`, `bitbucketbranches`, `bitbucketworkspaces` (optional) | `bitbucket://…` per tool | – |
| [Google](google.md) | `mods/google.ts` | on | `googlesearch` | `google://search/{query}` | – |
| [RSS](rss.md) | `mods/rss.ts` | on | `rssfeedsgetfeeds`, `rssfeedsgetfeed` | `rssfeeds://getfeeds`, `rssfeeds://getfeed/{url}` | – |
| [Weather](weather.md) | `mods/weather.ts` | on\* | `weathercity`, `weathercoordinates` | `weather://city/{city}`, `weather://coordinates/{lat}/{lon}` | – |
| [Location](location.md) | `mods/location.ts` | on | `locationgeolocation` | `location://geolocation` | – |
| [Selenium](selenium.md) | `mods/selenium.ts` | on | `seleniumstart` (`browser?`), `seleniumstop`, `seleniumsessions`, `seleniumopenurl`, `seleniumreload`, `seleniumsource`, `seleniumclick`, `seleniumpresskey`, `seleniumpresskeys`, `seleniumentervalue` | `selenium://sessions`, `selenium://source/{sessionId}` | – |
| [Matt Pocock skills](mattpocock.md) | `mods/mattpocock.ts` | on\*\* | `mattpocockskill_<category>_<skill>` | `mattpocock://skill_<category>_<skill>` | `skill_<category>_<skill>` |
| [Leitstellenspiel](leitstellenspiel.md) | `mods/leitstellenspiel.ts` | **off** | `leitstellenspielmission` | `leitstellenspiel://mission/{missionId}` | `Leitstellenspiel_create_scene` |

\* registers only when its credentials are in `secrets.json`
\*\* registers only when the git submodule is checked out

## Enabling and disabling

In `secrets.json`:

```json
"mods": [
  { "file": "mods/leitstellenspiel.ts", "className": "mcpLeitstellenspiel" },
  { "file": "mods/selenium.ts", "className": "mcpSelenium", "disabled": true }
]
```

See [configuration.md](../configuration.md#module-list).
