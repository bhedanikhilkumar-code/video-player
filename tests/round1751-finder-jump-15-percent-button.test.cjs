const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 15 percent button", "jump to 15 percent button seek local file", "#lpJump15Btn"]'));assert.ok(src.includes('id="lpJump15Btn"'));
console.log('PASS the feature finder points Jump to 15 percent button at the lpJump15Btn row');
