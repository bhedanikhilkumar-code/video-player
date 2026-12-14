const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy time left button", "copy time left button remaining clipboard local file", "#lpCopyLeftBtn"]'));assert.ok(src.includes('id="lpCopyLeftBtn"'));
console.log('PASS the feature finder points Copy time left button at the lpCopyLeftBtn row');
