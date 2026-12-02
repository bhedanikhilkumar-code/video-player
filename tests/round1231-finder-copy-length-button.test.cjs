const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy length button", "copy video length button duration total time clipboard local file", "#lpCopyLenBtn"]'));assert.ok(src.includes('id="lpCopyLenBtn"'));
console.log('PASS the feature finder points Copy length button at the lpCopyLenBtn row');
