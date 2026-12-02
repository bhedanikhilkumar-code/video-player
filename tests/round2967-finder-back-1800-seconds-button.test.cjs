const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 1800 seconds button", "back 1800 seconds button rewind seek local file", "#lpBack1800Btn"]'));assert.ok(src.includes('id="lpBack1800Btn"'));
console.log('PASS the feature finder points Back 1800 seconds button at the lpBack1800Btn row');
