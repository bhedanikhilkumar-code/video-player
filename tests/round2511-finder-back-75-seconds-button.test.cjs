const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 75 seconds button", "back 75 seconds button rewind seek local file", "#lpBack75Btn"]'));assert.ok(src.includes('id="lpBack75Btn"'));
console.log('PASS the feature finder points Back 75 seconds button at the lpBack75Btn row');
