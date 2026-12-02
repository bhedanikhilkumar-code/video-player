const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 15 seconds button", "forward 15 seconds button skip seek local file", "#lpFwd15Btn"]'));assert.ok(src.includes('id="lpFwd15Btn"'));
console.log('PASS the feature finder points Forward 15 seconds button at the lpFwd15Btn row');
