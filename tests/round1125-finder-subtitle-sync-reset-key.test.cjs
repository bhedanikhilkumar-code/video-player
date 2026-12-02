const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Subtitle sync reset key", "subtitle sync reset key f8 shortcut captions timing zero back default delay srt vtt local file", "#sc50"]'));assert.ok(src.includes('id="sc50"'));
console.log('PASS the feature finder points Subtitle sync reset key at the sc50 row');
