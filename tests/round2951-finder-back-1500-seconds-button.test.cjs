const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 1500 seconds button", "back 1500 seconds button rewind seek local file", "#lpBack1500Btn"]'));assert.ok(src.includes('id="lpBack1500Btn"'));
console.log('PASS the feature finder points Back 1500 seconds button at the lpBack1500Btn row');
