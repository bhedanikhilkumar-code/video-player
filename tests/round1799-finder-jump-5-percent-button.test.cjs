const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 5 percent button", "jump to 5 percent button seek local file", "#lpJump5Btn"]'));assert.ok(src.includes('id="lpJump5Btn"'));
console.log('PASS the feature finder points Jump to 5 percent button at the lpJump5Btn row');
