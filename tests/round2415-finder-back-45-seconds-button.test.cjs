const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 45 seconds button", "back 45 seconds button rewind seek local file", "#lpBack45Btn"]'));assert.ok(src.includes('id="lpBack45Btn"'));
console.log('PASS the feature finder points Back 45 seconds button at the lpBack45Btn row');
