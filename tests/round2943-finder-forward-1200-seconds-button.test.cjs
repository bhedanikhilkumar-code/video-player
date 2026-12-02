const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 1200 seconds button", "forward 1200 seconds button skip seek local file", "#lpFwd1200Btn"]'));assert.ok(src.includes('id="lpFwd1200Btn"'));
console.log('PASS the feature finder points Forward 1200 seconds button at the lpFwd1200Btn row');
