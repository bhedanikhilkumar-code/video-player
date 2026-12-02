const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 33 seconds button", "back 33 seconds button rewind seek local file", "#lpBack33Btn"]'));assert.ok(src.includes('id="lpBack33Btn"'));
console.log('PASS the feature finder points Back 33 seconds button at the lpBack33Btn row');
