const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 95 percent button", "jump to 95 percent button seek local file", "#lpJump95Btn"]'));assert.ok(src.includes('id="lpJump95Btn"'));
console.log('PASS the feature finder points Jump to 95 percent button at the lpJump95Btn row');
