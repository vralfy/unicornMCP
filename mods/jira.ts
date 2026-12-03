import JiraApi from "jira-client";
import postmanRequest from "postman-request";
import z from "zod";
import { registerMCPResource, registerMCPTool } from "./abstract.ts";

export const mcpJira = {
  register: (config, mcp, express) => new Promise((resolve, reject) => {
    try {
      const pluginName = 'Jira';
      if (!config.secrets?.jira?.server) {
        reject(new Error("No Jira server config found"));
        return;
      }
      const jiraServer = {
        "protocol": "https",
        "apiVersion": 2,
        "strictSSL": true,
        ...config.secrets.jira.server
      };
      // jira-client uses postman-request instead of fetch, so the proxy is passed per request.
      // proxy: null explicitly disables HTTP(S)_PROXY from the environment.
      const proxyUri = config.proxy?.uriFor?.('jira', `${jiraServer.protocol}://${jiraServer.host}`) ?? null;
      config.debug?.(`Jira: ${proxyUri ? 'via proxy' : 'direct'}`);
      // Same behaviour as jira-client's built-in request function, plus the proxy option
      const requestWithProxy = (options) => new Promise((resolve, reject) => {
        postmanRequest({ ...options, proxy: proxyUri }, (err, httpResponse) => {
          if (err) {
            reject(err);
          } else if (httpResponse.statusCode >= 400) {
            reject(httpResponse.body);
          } else {
            resolve(httpResponse.body);
          }
        });
      });
      const jira = new JiraApi({ ...jiraServer, request: requestWithProxy });
      const callbacks = {};

      [
        { name: 'User', jiraMethod: 'getCurrentUser', description: null, args: {} },
        { name: 'Project', jiraMethod: 'getProject', description: null, args: { projectId: z.string().describe('The ID of the Jira project to retrieve') } },
        { name: 'Ticket', jiraMethod: 'findIssue', description: null, args: { ticketId: z.string().describe('The ID of the Jira ticket to retrieve') } },
        { name: 'TicketHistory', jiraMethod: 'getIssueChangelog', description: null, args: { ticketId: z.string().describe('The ID of the Jira ticket to retrieve') } },
        { name: 'Board', jiraMethod: 'getBoard', description: null, args: { boardId: z.string().describe('The ID of the Jira board to retrieve') } },
        { name: 'LatestSprint', jiraMethod: 'getLastSprintForRapidView', description: null, args: { boardId: z.string().describe('The ID of the Jira board') } },
        { name: 'SprintIssues', jiraMethod: 'getSprintIssues', description: null, args: { boardId: z.string().describe('The ID of the Jira board'), sprintId: z.string().describe('The ID of the Sprint') } },
        { name: 'Transitions', jiraMethod: 'listTransitions', description: 'Lists the status transitions currently available for a Jira ticket', args: { ticketId: z.string().describe('The ID of the Jira ticket') } },
        { name: 'Comments', jiraMethod: 'getComments', description: 'Returns all comments of a Jira ticket', args: { ticketId: z.string().describe('The ID of the Jira ticket') } },
        { name: 'Worklogs', jiraMethod: 'getIssueWorklogs', description: 'Returns the logged work (worklogs) of a Jira ticket', args: { ticketId: z.string().describe('The ID of the Jira ticket') } },
        { name: 'Search', jiraMethod: 'searchJira', description: 'Searches Jira issues by JQL, e.g. "assignee = currentUser() AND resolution = Unresolved ORDER BY priority DESC"', args: { jql: z.string().describe('The JQL query') } }
      ].forEach(item => {
        callbacks[item.name] = async (args) => {
          const result = await jira[item.jiraMethod](...Object.values(args));
          return result;
        };
        registerMCPResource(config, mcp, callbacks, pluginName, item);
        registerMCPTool(config, mcp, callbacks, pluginName, item);
      });

      // Team backlog of an agile board like Jira's backlog view (future sprints + backlog, in rank order), compact per issue.
      // Default board: config.json or secrets.json jira.teamBoardId
      const defaultBoardId = config.jira?.teamBoardId ?? config.secrets?.jira?.teamBoardId;
      const backlogFields = 'summary,issuetype,status,priority,assignee,labels,fixVersions';
      callbacks['TeamBacklog'] = async (args) => {
        const boardId = args.boardId ?? defaultBoardId;
        if (!boardId) {
          throw new Error('No board given: pass boardId or set jira.teamBoardId in config.json');
        }
        const maxResults = Number(args.maxResults ?? 50);
        // Resource URIs deliver everything as strings
        const flag = (v) => v === true || v === 'true';
        const tags: string[] = (Array.isArray(args.tags) ? args.tags : args.tags ? [args.tags] : [])
          .map((t) => String(t).trim()).filter(Boolean);
        const quote = (v: string) => '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
        const jql = [
          // Sub-tasks (e.g. approvals) show up as separate backlog entries, so they are hidden by default
          flag(args.includeSubtasks) ? null : 'issuetype not in subTaskIssueTypes()',
          // By default only issues nobody has picked up yet
          flag(args.assigned) ? null : 'assignee is EMPTY',
          // Every given tag (Jira label) must be set
          ...tags.map((tag) => `labels = ${quote(tag)}`),
          args.jql ? `(${args.jql})` : null,
        ].filter(Boolean).join(' AND ') || undefined;
        // Like Jira's backlog view: planned (future) sprints first, then the backlog itself. On by default.
        const includeFutureSprints = args.includeFutureSprints === undefined || flag(args.includeFutureSprints);
        const board = String(boardId);

        // jira-client rejects with the response body on HTTP errors
        const load = async (what: string, request: () => Promise<any>) => {
          try {
            return await request();
          } catch (e: any) {
            throw new Error(e?.message ?? `Loading ${what} of board ${board} failed: ${(e?.errorMessages ?? []).join(', ') || JSON.stringify(e)}`);
          }
        };

        const futureSprints = includeFutureSprints
          ? ((await load('the future sprints', () => jira.getAllSprints(board, 0, 50, 'future')))?.values ?? [])
          : [];
        // All requests in parallel; maxResults applies to the combined list below
        const [backlog, ...sprintResults] = await Promise.all([
          load('the backlog', () => jira.getIssuesForBacklog(board, 0, maxResults, jql, true, backlogFields)),
          ...futureSprints.map((sprint) => load(`sprint "${sprint.name}"`,
            () => jira.getBoardIssuesForSprint(board, String(sprint.id), 0, maxResults, jql, true, backlogFields))),
        ]);

        const browse = `${jiraServer.protocol}://${jiraServer.host}/browse/`;
        const compact = (sprintName: string | null) => (issue) => ({
          key: issue.key,
          summary: issue.fields?.summary,
          type: issue.fields?.issuetype?.name,
          status: issue.fields?.status?.name,
          priority: issue.fields?.priority?.name,
          assignee: issue.fields?.assignee?.displayName ?? null,
          labels: issue.fields?.labels ?? [],
          fixVersions: (issue.fields?.fixVersions ?? []).map((v) => v.name),
          sprint: sprintName,
          url: browse + issue.key,
        });
        const allIssues = [
          ...futureSprints.flatMap((sprint, i) => (sprintResults[i]?.issues ?? []).map(compact(sprint.name))),
          ...(backlog?.issues ?? []).map(compact(null)),
        ];
        const issues = allIssues.slice(0, maxResults);

        return {
          boardId: board,
          total: (backlog?.total ?? 0) + sprintResults.reduce((sum, r) => sum + (r?.total ?? 0), 0),
          shown: issues.length,
          ...(includeFutureSprints ? {
            futureSprints: futureSprints.map((sprint, i) => ({
              id: sprint.id, name: sprint.name, startDate: sprint.startDate ?? null, total: sprintResults[i]?.total ?? 0,
            })),
          } : {}),
          backlogTotal: backlog?.total ?? 0,
          issues,
        };
      };
      {
        const backlogDescription = 'Returns the team backlog of a Jira board like Jira\'s backlog view as a compact list:'
          + ' issues of the planned (future) sprints first, then the backlog itself, each in rank order. Every issue names its sprint (null = backlog).'
          + ' By default only unassigned issues without sub-tasks.';
        registerMCPTool(config, mcp, callbacks, pluginName, {
          name: 'TeamBacklog',
          description: backlogDescription + (defaultBoardId ? ` Defaults to board ${defaultBoardId}.` : ' Needs a boardId.'),
          args: {
            boardId: z.string().describe('The ID of the Jira board' + (defaultBoardId ? `, defaults to ${defaultBoardId}` : '')).optional(),
            assigned: z.boolean().describe('Also list issues that are already assigned, default false').optional(),
            tags: z.union([z.string(), z.array(z.string())]).describe('Only issues having this tag (Jira label); with several tags all of them must be set').optional(),
            jql: z.string().describe('Additional JQL filter, e.g. "priority = 2"').optional(),
            maxResults: z.number().int().min(1).max(200).describe('Max number of issues, default 50').optional(),
            includeSubtasks: z.boolean().describe('Also list sub-tasks (e.g. approvals), default false').optional(),
            includeFutureSprints: z.boolean().describe('Also list issues already planned into future sprints, default true; false = only the backlog itself').optional(),
          },
        });

        // Resources: the default board as fixed URI (jira://teambacklog) and any board as template (jira://teambacklogofboard/{boardId})
        if (defaultBoardId) {
          registerMCPResource(config, mcp, callbacks, pluginName, {
            name: 'TeamBacklog',
            description: backlogDescription + ` Board ${defaultBoardId}.`,
            args: {},
          });
        }
        callbacks['TeamBacklogOfBoard'] = (args) => callbacks['TeamBacklog'](args);
        registerMCPResource(config, mcp, callbacks, pluginName, {
          name: 'TeamBacklogOfBoard',
          description: backlogDescription,
          args: { boardId: z.string().describe('The ID of the Jira board') },
        });
      }

      callbacks['Ticket'] = async (args) => {
        const url = jiraServer.protocol + '://' + jiraServer.host + '/browse/' + (args.ticketId || '');
        const ticket = await jira.findIssue(args.ticketId);
        ticket.url = url;

        // Resolves the parent chain (sub-task -> story -> epic)
        if (ticket?.fields?.parent?.key) {
          ticket.parent = await callbacks['Ticket']({ ticketId: ticket.fields.parent.key });
        }

        return ticket;
      };

      resolve(null);
    } catch (error) {
      reject(error);
    }
  })
};
