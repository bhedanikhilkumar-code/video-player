const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 900 seconds button", "forward 900 seconds button skip seek local file", "#lpFwd900Btn"]'));assert.ok(src.includes('id="lpFwd900Btn"'));
console.log('PASS the feature finder points Forward 900 seconds button at the lpFwd900Btn row');
