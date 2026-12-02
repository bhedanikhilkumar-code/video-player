const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 840 seconds button", "forward 840 seconds button skip seek local file", "#lpFwd840Btn"]'));assert.ok(src.includes('id="lpFwd840Btn"'));
console.log('PASS the feature finder points Forward 840 seconds button at the lpFwd840Btn row');
