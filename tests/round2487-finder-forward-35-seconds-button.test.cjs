const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 35 seconds button", "forward 35 seconds button skip seek local file", "#lpFwd35Btn"]'));assert.ok(src.includes('id="lpFwd35Btn"'));
console.log('PASS the feature finder points Forward 35 seconds button at the lpFwd35Btn row');
