const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 780 seconds button", "forward 780 seconds button skip seek local file", "#lpFwd780Btn"]'));assert.ok(src.includes('id="lpFwd780Btn"'));
console.log('PASS the feature finder points Forward 780 seconds button at the lpFwd780Btn row');
