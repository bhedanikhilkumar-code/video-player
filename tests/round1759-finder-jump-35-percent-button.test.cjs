const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Jump to 35 percent button", "jump to 35 percent button seek local file", "#lpJump35Btn"]'));assert.ok(src.includes('id="lpJump35Btn"'));
console.log('PASS the feature finder points Jump to 35 percent button at the lpJump35Btn row');
