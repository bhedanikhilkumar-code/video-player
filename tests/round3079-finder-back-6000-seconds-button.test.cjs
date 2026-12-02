const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 6000 seconds button", "back 6000 seconds button rewind seek local file", "#lpBack6000Btn"]'));assert.ok(src.includes('id="lpBack6000Btn"'));
console.log('PASS the feature finder points Back 6000 seconds button at the lpBack6000Btn row');
