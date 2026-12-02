const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 660 seconds button", "forward 660 seconds button skip seek local file", "#lpFwd660Btn"]'));assert.ok(src.includes('id="lpFwd660Btn"'));
console.log('PASS the feature finder points Forward 660 seconds button at the lpFwd660Btn row');
