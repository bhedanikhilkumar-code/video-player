const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 4 seconds button", "back 4 seconds button rewind seek local file", "#lpBack4Btn"]'));assert.ok(src.includes('id="lpBack4Btn"'));
console.log('PASS the feature finder points Back 4 seconds button at the lpBack4Btn row');
