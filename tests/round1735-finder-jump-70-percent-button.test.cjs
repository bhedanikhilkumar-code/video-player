const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 70 percent button", "jump to 70 percent button seek local file", "#lpJump70Btn"]'));assert.ok(src.includes('id="lpJump70Btn"'));
console.log('PASS the feature finder points Jump to 70 percent button at the lpJump70Btn row');
