const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 40 percent button", "jump to 40 percent button seek local file", "#lpJump40Btn"]'));assert.ok(src.includes('id="lpJump40Btn"'));
console.log('PASS the feature finder points Jump to 40 percent button at the lpJump40Btn row');
