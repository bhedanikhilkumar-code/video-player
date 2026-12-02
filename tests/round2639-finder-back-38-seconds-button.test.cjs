const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 38 seconds button", "back 38 seconds button rewind seek local file", "#lpBack38Btn"]'));assert.ok(src.includes('id="lpBack38Btn"'));
console.log('PASS the feature finder points Back 38 seconds button at the lpBack38Btn row');
