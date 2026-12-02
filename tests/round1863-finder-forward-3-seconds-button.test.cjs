const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 3 seconds button", "forward 3 seconds button skip seek local file", "#lpFwd3Btn"]'));assert.ok(src.includes('id="lpFwd3Btn"'));
console.log('PASS the feature finder points Forward 3 seconds button at the lpFwd3Btn row');
