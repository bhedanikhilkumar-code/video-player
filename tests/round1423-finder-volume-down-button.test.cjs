const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Volume down button", "volume down a little button quieter 10 percent local file", "#lpVolDownBtn"]'));assert.ok(src.includes('id="lpVolDownBtn"'));
console.log('PASS the feature finder points Volume down button at the lpVolDownBtn row');
