const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 4200 seconds button", "back 4200 seconds button rewind seek local file", "#lpBack4200Btn"]'));assert.ok(src.includes('id="lpBack4200Btn"'));
console.log('PASS the feature finder points Back 4200 seconds button at the lpBack4200Btn row');
