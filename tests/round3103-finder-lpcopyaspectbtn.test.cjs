const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy aspect ratio button", "copy aspect ratio button 16:9 width height shape clipboard local file", "#lpCopyAspectBtn"]'));assert.ok(src.includes('id="lpCopyAspectBtn"'));
console.log('PASS the feature finder points Copy aspect ratio button at the lpCopyAspectBtn row');
