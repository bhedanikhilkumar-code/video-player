const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Subtitle size key", "subtitle size key insert shortcut captions small medium large text cycle local file", "#sc46"]'));assert.ok(src.includes('id="sc46"'));
console.log('PASS the feature finder points Subtitle size key at the sc46 row');
