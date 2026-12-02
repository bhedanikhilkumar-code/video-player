const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 960 seconds button", "forward 960 seconds button skip seek local file", "#lpFwd960Btn"]'));assert.ok(src.includes('id="lpFwd960Btn"'));
console.log('PASS the feature finder points Forward 960 seconds button at the lpFwd960Btn row');
