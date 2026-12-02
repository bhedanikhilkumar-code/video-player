const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 2 seconds button", "forward 2 seconds button skip seek local file", "#lpFwd2Btn"]'));assert.ok(src.includes('id="lpFwd2Btn"'));
console.log('PASS the feature finder points Forward 2 seconds button at the lpFwd2Btn row');
