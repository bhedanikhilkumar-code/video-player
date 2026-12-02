const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy file type button", "copy file type button format mime extension clipboard local file", "#lpCopyTypeBtn"]'));assert.ok(src.includes('id="lpCopyTypeBtn"'));
console.log('PASS the feature finder points Copy file type button at the lpCopyTypeBtn row');
