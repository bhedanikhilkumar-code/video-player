const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy error state button", "copy error state button media error none aborted network decode unsupported clipboard local file", "#lpCopyErrBtn"]'));assert.ok(src.includes('id="lpCopyErrBtn"'));
console.log('PASS the feature finder points Copy error state button at the lpCopyErrBtn row');
