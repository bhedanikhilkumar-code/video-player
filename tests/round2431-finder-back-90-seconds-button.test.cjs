const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 90 seconds button", "back 90 seconds button rewind seek local file", "#lpBack90Btn"]'));assert.ok(src.includes('id="lpBack90Btn"'));
console.log('PASS the feature finder points Back 90 seconds button at the lpBack90Btn row');
