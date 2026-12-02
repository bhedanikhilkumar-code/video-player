const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy video size button", "copy video size button resolution width height pixels clipboard local file", "#lpCopyResBtn"]'));assert.ok(src.includes('id="lpCopyResBtn"'));
console.log('PASS the feature finder points Copy video size button at the lpCopyResBtn row');
