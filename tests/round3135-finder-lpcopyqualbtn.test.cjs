const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy quality label button", "copy quality label button 720p 1080p resolution height clipboard local file", "#lpCopyQualBtn"]'));assert.ok(src.includes('id="lpCopyQualBtn"'));
console.log('PASS the feature finder points Copy quality label button at the lpCopyQualBtn row');
