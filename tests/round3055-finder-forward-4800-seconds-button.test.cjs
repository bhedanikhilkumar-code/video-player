const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 4800 seconds button", "forward 4800 seconds button skip seek local file", "#lpFwd4800Btn"]'));assert.ok(src.includes('id="lpFwd4800Btn"'));
console.log('PASS the feature finder points Forward 4800 seconds button at the lpFwd4800Btn row');
