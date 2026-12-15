'use strict';
const { runAcceptance } = require('../backend/workspace/acceptance');
if(process.argv.length!==3||process.argv[2]!=='--run-disposable-dev-fixture') {
  console.error('Refused. See docs/SETUP_AND_CONFIGURATION.md#persistent-development-workspace. Explicit disposable development fixture required.');
  process.exitCode=2;
} else {
  runAcceptance({env:process.env,mark:line=>console.log(line)})
    .then(result=>{
      if(result.passed) console.log('PASS development Supabase acceptance. No fixture records retained. Not release acceptance.');
      else {
        console.error('FAIL development Supabase acceptance. Stage: '+(result.failure||'cleanup')+'. Keep workspace disabled; inspect development configuration.');
        if(result.cleanupFailed) console.error('Cleanup or logout could not be confirmed. Review disposable test accounts before retrying.');
        process.exitCode=1;
      }
    })
    .catch(()=>{console.error('Refused: invalid configuration or missing two-account acknowledgement. No credential values printed.');process.exitCode=2;});
}
