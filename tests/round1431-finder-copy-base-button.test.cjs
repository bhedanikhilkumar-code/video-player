const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Copy base name button", "copy name without extension button file name title clipboard local file", "#lpCopyBaseBtn"]'));assert.ok(src.includes('id="lpCopyBaseBtn"'));
console.log('PASS the feature finder points Copy base name button at the lpCopyBaseBtn row');
