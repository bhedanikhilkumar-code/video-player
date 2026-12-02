const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 300 seconds button", "back 300 seconds button rewind seek local file", "#lpBack300Btn"]'));assert.ok(src.includes('id="lpBack300Btn"'));
console.log('PASS the feature finder points Back 300 seconds button at the lpBack300Btn row');
