const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy time in seconds button", "copy time in seconds button plain seconds decimal timestamp clipboard local file", "#lpCopySecBtn"]'));assert.ok(src.includes('id="lpCopySecBtn"'));
console.log('PASS the feature finder points Copy time in seconds button at the lpCopySecBtn row');
