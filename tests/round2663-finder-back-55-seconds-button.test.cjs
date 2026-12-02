const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 55 seconds button", "back 55 seconds button rewind seek local file", "#lpBack55Btn"]'));assert.ok(src.includes('id="lpBack55Btn"'));
console.log('PASS the feature finder points Back 55 seconds button at the lpBack55Btn row');
