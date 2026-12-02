const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Restart file button", "restart file button start over beginning back to zero play again local file", "#lpRestartBtn"]'));assert.ok(src.includes('id="lpRestartBtn"'));
console.log('PASS the feature finder points Restart file button at the lpRestartBtn row');
