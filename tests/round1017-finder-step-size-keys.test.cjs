const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Step size keys", "step size keys round brackets shortcut frame step fps precise previous next 24 25 30 60 frame by frame local file", "#sc38"]'));assert.ok(src.includes('id="sc38"'));
console.log('PASS the feature finder points Step size keys at the sc38 row');
