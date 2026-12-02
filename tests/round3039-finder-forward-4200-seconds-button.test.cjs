const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 4200 seconds button", "forward 4200 seconds button skip seek local file", "#lpFwd4200Btn"]'));assert.ok(src.includes('id="lpFwd4200Btn"'));
console.log('PASS the feature finder points Forward 4200 seconds button at the lpFwd4200Btn row');
