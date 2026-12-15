// Read-only local diagnostics. Does not print secrets or connect to Kite.
require('dotenv').config({path:require('path').join(__dirname,'../.env')});
const fs=require('fs'),path=require('path');
const {configurationIssues}=require('../backend/services/profile-broker.service');
const issues=configurationIssues();
console.log('Broker configuration:',issues.length?'INCOMPLETE':'READY');
for(const issue of issues)console.log(' - '+issue);
const owner=process.env.OWNER_PROFILE;
if(owner&&/^[a-z0-9_-]{2,30}$/.test(owner)){
  const dir=path.join(__dirname,'../profiles',owner);
  console.log('Owner profile exists:',fs.existsSync(path.join(dir,'config.json'))?'yes':'no');
  console.log('Owner profile has auth record:',fs.existsSync(path.join(dir,'auth.json'))?'yes (browser must hold matching token)':'no (sign in once using private owner invite code)');
  console.log('Owner invite code configured:',process.env.OWNER_INVITE_CODE?'yes':'no');
}
console.log('This reads local environment and files, not the running server or browser. Restart the backend and use the card\'s Check again button.');
if(issues.length)process.exitCode=1;
