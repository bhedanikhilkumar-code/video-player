const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Balance nudge keys", "balance nudge keys f3 f4 shortcut left right stereo pan speaker ear local file", "#sc48"]'));assert.ok(src.includes('id="sc48"'));
console.log('PASS the feature finder points Balance nudge keys at the sc48 row');
