const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 40 seconds button", "forward 40 seconds button skip seek local file", "#lpFwd40Btn"]'));assert.ok(src.includes('id="lpFwd40Btn"'));
console.log('PASS the feature finder points Forward 40 seconds button at the lpFwd40Btn row');
