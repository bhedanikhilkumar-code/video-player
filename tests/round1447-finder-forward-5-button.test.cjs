const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 5s button", "forward 5 seconds button skip ahead fast forward local file", "#lpFwd5Btn"]'));assert.ok(src.includes('id="lpFwd5Btn"'));
console.log('PASS the feature finder points Forward 5s button at the lpFwd5Btn row');
