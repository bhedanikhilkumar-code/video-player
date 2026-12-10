const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Subtitle sync keys", "subtitle sync keys f6 f7 shortcut captions earlier later delay timing srt vtt local file five seconds 5 s shift big jump", "#sc49"]'));assert.ok(src.includes('id="sc49"'));
console.log('PASS the feature finder points Subtitle sync keys at the sc49 row');
