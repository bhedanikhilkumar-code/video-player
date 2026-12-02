const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 780 seconds button", "back 780 seconds button rewind seek local file", "#lpBack780Btn"]'));assert.ok(src.includes('id="lpBack780Btn"'));
console.log('PASS the feature finder points Back 780 seconds button at the lpBack780Btn row');
