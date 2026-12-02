const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 5s button", "back 5 seconds button rewind skip backward local file", "#lpBack5Btn"]'));assert.ok(src.includes('id="lpBack5Btn"'));
console.log('PASS the feature finder points Back 5s button at the lpBack5Btn row');
