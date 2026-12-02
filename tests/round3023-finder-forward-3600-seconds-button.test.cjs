const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 3600 seconds button", "forward 3600 seconds button skip seek local file", "#lpFwd3600Btn"]'));assert.ok(src.includes('id="lpFwd3600Btn"'));
console.log('PASS the feature finder points Forward 3600 seconds button at the lpFwd3600Btn row');
