const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 8 seconds button", "back 8 seconds button rewind seek local file", "#lpBack8Btn"]'));assert.ok(src.includes('id="lpBack8Btn"'));
console.log('PASS the feature finder points Back 8 seconds button at the lpBack8Btn row');
