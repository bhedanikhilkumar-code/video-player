const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Forward 5400 seconds button", "forward 5400 seconds button skip seek local file", "#lpFwd5400Btn"]'));assert.ok(src.includes('id="lpFwd5400Btn"'));
console.log('PASS the feature finder points Forward 5400 seconds button at the lpFwd5400Btn row');
