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
