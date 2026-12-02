const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 150 seconds button", "back 150 seconds button rewind seek local file", "#lpBack150Btn"]'));assert.ok(src.includes('id="lpBack150Btn"'));
console.log('PASS the feature finder points Back 150 seconds button at the lpBack150Btn row');
