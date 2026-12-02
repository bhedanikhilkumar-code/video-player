const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 300 seconds button", "forward 300 seconds button skip seek local file", "#lpFwd300Btn"]'));assert.ok(src.includes('id="lpFwd300Btn"'));
console.log('PASS the feature finder points Forward 300 seconds button at the lpFwd300Btn row');
