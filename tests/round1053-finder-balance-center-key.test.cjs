const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Balance center key", "balance center key tilde shortcut left right stereo pan reset middle local file", "#sc42"]'));assert.ok(src.includes('id="sc42"'));
console.log('PASS the feature finder points Balance center key at the sc42 row');
