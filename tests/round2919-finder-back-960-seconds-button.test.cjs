const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 960 seconds button", "back 960 seconds button rewind seek local file", "#lpBack960Btn"]'));assert.ok(src.includes('id="lpBack960Btn"'));
console.log('PASS the feature finder points Back 960 seconds button at the lpBack960Btn row');
