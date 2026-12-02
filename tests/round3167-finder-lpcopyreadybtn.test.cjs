const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy ready state button", "copy ready state button media ready metadata frame enough to play clipboard local file", "#lpCopyReadyBtn"]'));assert.ok(src.includes('id="lpCopyReadyBtn"'));
console.log('PASS the feature finder points Copy ready state button at the lpCopyReadyBtn row');
