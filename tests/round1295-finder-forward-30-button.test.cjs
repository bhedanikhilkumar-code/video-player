const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 30s button", "forward 30 seconds button skip ahead fast forward local file", "#lpFwd30Btn"]'));assert.ok(src.includes('id="lpFwd30Btn"'));
console.log('PASS the feature finder points Forward 30s button at the lpFwd30Btn row');
