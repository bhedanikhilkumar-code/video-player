const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 2 seconds button", "back 2 seconds button rewind seek local file", "#lpBack2Btn"]'));assert.ok(src.includes('id="lpBack2Btn"'));
console.log('PASS the feature finder points Back 2 seconds button at the lpBack2Btn row');
