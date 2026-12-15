'use strict';
const { createWorkspaceRepository } = require('./repository');
function configureWorkspace(env, provider, request = fetch) {
  if (env.HOSTED_WORKSPACE_ENABLED !== 'true') return null;
  if (!provider || env.HOSTED_WORKSPACE_SCHEMA_READY_ACK !== 'true') {
    throw new Error('Workspace requires reviewed development schema and isolation acknowledgement.');
  }
  return createWorkspaceRepository({ url:env.HOSTED_AUTH_URL,key:env.HOSTED_AUTH_PUBLISHABLE_KEY,request });
}
module.exports={configureWorkspace};
