const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 180 seconds button", "back 180 seconds button rewind seek local file", "#lpBack180Btn"]'));assert.ok(src.includes('id="lpBack180Btn"'));
console.log('PASS the feature finder points Back 180 seconds button at the lpBack180Btn row');
