const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 6000 seconds button", "forward 6000 seconds button skip seek local file", "#lpFwd6000Btn"]'));assert.ok(src.includes('id="lpFwd6000Btn"'));
console.log('PASS the feature finder points Forward 6000 seconds button at the lpFwd6000Btn row');
