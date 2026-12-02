const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 4800 seconds button", "back 4800 seconds button rewind seek local file", "#lpBack4800Btn"]'));assert.ok(src.includes('id="lpBack4800Btn"'));
console.log('PASS the feature finder points Back 4800 seconds button at the lpBack4800Btn row');
