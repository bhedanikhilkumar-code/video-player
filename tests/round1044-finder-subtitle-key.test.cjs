const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Subtitle file key", "subtitle file key pipe shortcut srt vtt captions load open local file", "#sc41"]'));assert.ok(src.includes('id="sc41"'));
console.log('PASS the feature finder points Subtitle file key at the sc41 row');
