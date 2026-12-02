const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 30s button", "back 30 seconds button rewind skip backward local file", "#lpBack30Btn"]'));assert.ok(src.includes('id="lpBack30Btn"'));
console.log('PASS the feature finder points Back 30s button at the lpBack30Btn row');
