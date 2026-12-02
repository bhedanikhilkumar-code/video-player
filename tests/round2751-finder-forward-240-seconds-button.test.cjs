const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 240 seconds button", "forward 240 seconds button skip seek local file", "#lpFwd240Btn"]'));assert.ok(src.includes('id="lpFwd240Btn"'));
console.log('PASS the feature finder points Forward 240 seconds button at the lpFwd240Btn row');
