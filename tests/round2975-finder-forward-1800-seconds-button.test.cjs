const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 1800 seconds button", "forward 1800 seconds button skip seek local file", "#lpFwd1800Btn"]'));assert.ok(src.includes('id="lpFwd1800Btn"'));
console.log('PASS the feature finder points Forward 1800 seconds button at the lpFwd1800Btn row');
