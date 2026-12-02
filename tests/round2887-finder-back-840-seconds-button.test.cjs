const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 840 seconds button", "back 840 seconds button rewind seek local file", "#lpBack840Btn"]'));assert.ok(src.includes('id="lpBack840Btn"'));
console.log('PASS the feature finder points Back 840 seconds button at the lpBack840Btn row');
