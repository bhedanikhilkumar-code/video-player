const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Back 540 seconds button", "back 540 seconds button rewind seek local file", "#lpBack540Btn"]'));assert.ok(src.includes('id="lpBack540Btn"'));
console.log('PASS the feature finder points Back 540 seconds button at the lpBack540Btn row');
