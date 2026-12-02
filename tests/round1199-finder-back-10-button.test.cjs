const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 10s button", "back 10 seconds button rewind skip backward local file", "#lpBack10Btn"]'));assert.ok(src.includes('id="lpBack10Btn"'));
console.log('PASS the feature finder points Back 10s button at the lpBack10Btn row');
