'use strict';
// Canonical local account runtime only. Reuse the existing app-wide .env.
if(process.env.DOTENV_CONFIG_PATH){
  const loaded=require('dotenv').config({path:process.env.DOTENV_CONFIG_PATH});
  if(loaded.error)throw new Error('Private account environment file could not be loaded');
}
// Otherwise use already-exported variables, not the legacy .env file.
process.env.APP_AUTH_MODE='supabase';
process.env.HOSTED_AUTH_PORT='5000';
process.env.HOSTED_CANONICAL_APP='true';
process.env.HOSTED_DEV_ORIGIN='http://127.0.0.1:3000';
require('../backend/hosted-auth-server');
