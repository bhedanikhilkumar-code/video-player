const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 6 seconds button", "back 6 seconds button rewind seek local file", "#lpBack6Btn"]'));assert.ok(src.includes('id="lpBack6Btn"'));
console.log('PASS the feature finder points Back 6 seconds button at the lpBack6Btn row');
