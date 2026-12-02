const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 480 seconds button", "forward 480 seconds button skip seek local file", "#lpFwd480Btn"]'));assert.ok(src.includes('id="lpFwd480Btn"'));
console.log('PASS the feature finder points Forward 480 seconds button at the lpFwd480Btn row');
