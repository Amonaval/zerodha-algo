'use strict';
// One local app: original dashboard + optional account section. Only import
// app-wide HOSTED_* settings from the existing private account env file.
if(process.env.DOTENV_CONFIG_PATH){
  try{
    const {readFileSync}=require('node:fs');
    const values=require('dotenv').parse(readFileSync(process.env.DOTENV_CONFIG_PATH));
    for(const [key,value] of Object.entries(values))if(key.startsWith('HOSTED_')&&process.env[key]===undefined)process.env[key]=value;
  }catch{console.warn('Optional account environment file unavailable; original dashboard remains available.');}
}
process.env.APP_AUTH_MODE='legacy';
process.env.PORT='5000';
process.env.EQUITYSAAR_LOCAL_ACCOUNT_SECTION='true';
require('../backend/server');
