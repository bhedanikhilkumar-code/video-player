const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 480 seconds button", "back 480 seconds button rewind seek local file", "#lpBack480Btn"]'));assert.ok(src.includes('id="lpBack480Btn"'));
console.log('PASS the feature finder points Back 480 seconds button at the lpBack480Btn row');
