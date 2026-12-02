const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 600 seconds button", "back 600 seconds button rewind seek local file", "#lpBack600Btn"]'));assert.ok(src.includes('id="lpBack600Btn"'));
console.log('PASS the feature finder points Back 600 seconds button at the lpBack600Btn row');
