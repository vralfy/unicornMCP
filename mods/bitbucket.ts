import Bitbucket from "bitbucket";
import z from "zod";
import { registerMCPResource, registerMCPTool } from "./abstract.ts";

export const mcpBitbucket = {
  register: (config, mcp, express) => new Promise((resolve, reject) => {
    try {
      const pluginName = 'Bitbucket';
      if (!config.secrets?.bitbucket?.server) {
        reject(new Error("No Bitbucket server config found"));
        return;
      }

      const bitbucketServer = config.secrets.bitbucket.server;
      const bitbucket = new Bitbucket.Bitbucket({
        ...bitbucketServer,
        request: {
          timeout: 20,
          ...(bitbucketServer.request ?? {}),
          // Route requests through the per-module proxy switch (see mcp.ts) instead of node-fetch's default agent
          ...(config.proxy?.fetchFor ? { fetch: config.proxy.fetchFor('bitbucket') } : {}),
        },
      });

      const callbacks = {};
      const defaultWorkspace = config.bitbucket?.workspace;
      const enableWorkspace = !(defaultWorkspace || defaultWorkspace === null);
      const workspaceDescription = enableWorkspace ? { workspace: z.string().describe('Workspace name') } : {};

      [
        ...(enableWorkspace ? [{ name: 'Workspaces', section: 'workspaces', method: 'getWorkspaces', description: null, args: { } }] : []),
        { name: 'Project', section: 'projects', method: 'getProject', description: null, args: { ...workspaceDescription, project_key: z.string().describe('Project key') } },
        { name: 'Branches', section: 'repositories', method: 'listBranches', description: null, args: { ...workspaceDescription, repo_slug: z.string().describe('Repository name') } },
      ].forEach(item => {
        callbacks[item.name] = async (args) => {
          return new Promise((resolve, reject) => {
            bitbucket[item.section][item.method]({...args, ...( enableWorkspace ? {} : { workspace: defaultWorkspace })}).then((data) => resolve(data)).catch(err => reject(err));
          });
        };

        registerMCPResource(config, mcp, callbacks, pluginName, item);
        registerMCPTool(config, mcp, callbacks, pluginName, item);
      });

      resolve(null);
    } catch (error) {
      reject(error);
    }
  })
};
