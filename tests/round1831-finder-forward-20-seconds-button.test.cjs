const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 20 seconds button", "forward 20 seconds button skip seek local file", "#lpFwd20Btn"]'));assert.ok(src.includes('id="lpFwd20Btn"'));
console.log('PASS the feature finder points Forward 20 seconds button at the lpFwd20Btn row');
