const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 55 percent button", "jump to 55 percent button seek local file", "#lpJump55Btn"]'));assert.ok(src.includes('id="lpJump55Btn"'));
console.log('PASS the feature finder points Jump to 55 percent button at the lpJump55Btn row');
