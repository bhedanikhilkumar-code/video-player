const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 75 seconds button", "forward 75 seconds button skip seek local file", "#lpFwd75Btn"]'));assert.ok(src.includes('id="lpFwd75Btn"'));
console.log('PASS the feature finder points Forward 75 seconds button at the lpFwd75Btn row');
