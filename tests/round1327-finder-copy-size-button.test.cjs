const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy file size button", "copy file size button bytes kb mb clipboard local file", "#lpCopyBytesBtn"]'));assert.ok(src.includes('id="lpCopyBytesBtn"'));
console.log('PASS the feature finder points Copy file size button at the lpCopyBytesBtn row');
