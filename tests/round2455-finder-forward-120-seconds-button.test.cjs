const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 120 seconds button", "forward 120 seconds button skip seek local file", "#lpFwd120Btn"]'));assert.ok(src.includes('id="lpFwd120Btn"'));
console.log('PASS the feature finder points Forward 120 seconds button at the lpFwd120Btn row');
