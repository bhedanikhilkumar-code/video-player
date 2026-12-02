const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy end time button", "copy total length with time button position duration clipboard local file", "#lpCopyEndBtn"]'));assert.ok(src.includes('id="lpCopyEndBtn"'));
console.log('PASS the feature finder points Copy end time button at the lpCopyEndBtn row');
