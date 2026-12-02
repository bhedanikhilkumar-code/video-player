const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 25 seconds button", "forward 25 seconds button skip seek local file", "#lpFwd25Btn"]'));assert.ok(src.includes('id="lpFwd25Btn"'));
console.log('PASS the feature finder points Forward 25 seconds button at the lpFwd25Btn row');
