const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 360 seconds button", "forward 360 seconds button skip seek local file", "#lpFwd360Btn"]'));assert.ok(src.includes('id="lpFwd360Btn"'));
console.log('PASS the feature finder points Forward 360 seconds button at the lpFwd360Btn row');
