const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 150 seconds button", "forward 150 seconds button skip seek local file", "#lpFwd150Btn"]'));assert.ok(src.includes('id="lpFwd150Btn"'));
console.log('PASS the feature finder points Forward 150 seconds button at the lpFwd150Btn row');
