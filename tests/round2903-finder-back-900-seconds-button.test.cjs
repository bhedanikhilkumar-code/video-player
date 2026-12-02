const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 900 seconds button", "back 900 seconds button rewind seek local file", "#lpBack900Btn"]'));assert.ok(src.includes('id="lpBack900Btn"'));
console.log('PASS the feature finder points Back 900 seconds button at the lpBack900Btn row');
