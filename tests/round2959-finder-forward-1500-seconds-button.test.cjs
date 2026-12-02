const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 1500 seconds button", "forward 1500 seconds button skip seek local file", "#lpFwd1500Btn"]'));assert.ok(src.includes('id="lpFwd1500Btn"'));
console.log('PASS the feature finder points Forward 1500 seconds button at the lpFwd1500Btn row');
