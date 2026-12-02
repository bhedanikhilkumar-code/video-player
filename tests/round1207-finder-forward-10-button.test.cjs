const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 10s button", "forward 10 seconds button skip ahead fast forward local file", "#lpFwd10Btn"]'));assert.ok(src.includes('id="lpFwd10Btn"'));
console.log('PASS the feature finder points Forward 10s button at the lpFwd10Btn row');
