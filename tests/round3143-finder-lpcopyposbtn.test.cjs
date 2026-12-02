const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy time and length button", "copy time and length button position total duration clipboard local file", "#lpCopyPosBtn"]'));assert.ok(src.includes('id="lpCopyPosBtn"'));
console.log('PASS the feature finder points Copy time and length button at the lpCopyPosBtn row');
