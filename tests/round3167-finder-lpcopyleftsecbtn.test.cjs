const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy time left in seconds button", "copy time left in seconds button remaining plain seconds decimal clipboard local file", "#lpCopyLeftSecBtn"]'));assert.ok(src.includes('id="lpCopyLeftSecBtn"'));
console.log('PASS the feature finder points Copy time left in seconds button at the lpCopyLeftSecBtn row');
