const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy time button", "copy time button current time clipboard timestamp position share local file", "#lpCopyTimeBtn"]'));assert.ok(src.includes('id="lpCopyTimeBtn"'));
console.log('PASS the feature finder points Copy time button at the lpCopyTimeBtn row');
