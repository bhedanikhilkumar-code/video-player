const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 28 seconds button", "back 28 seconds button rewind seek local file", "#lpBack28Btn"]'));assert.ok(src.includes('id="lpBack28Btn"'));
console.log('PASS the feature finder points Back 28 seconds button at the lpBack28Btn row');
