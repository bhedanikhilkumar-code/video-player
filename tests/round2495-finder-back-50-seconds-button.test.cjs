const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 50 seconds button", "back 50 seconds button rewind seek local file", "#lpBack50Btn"]'));assert.ok(src.includes('id="lpBack50Btn"'));
console.log('PASS the feature finder points Back 50 seconds button at the lpBack50Btn row');
