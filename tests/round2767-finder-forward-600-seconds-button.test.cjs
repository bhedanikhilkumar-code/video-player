const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 600 seconds button", "forward 600 seconds button skip seek local file", "#lpFwd600Btn"]'));assert.ok(src.includes('id="lpFwd600Btn"'));
console.log('PASS the feature finder points Forward 600 seconds button at the lpFwd600Btn row');
