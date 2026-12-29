const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Jump to 20 percent button", "jump to 20 percent button seek local file", "#lpJump20Btn"]'));assert.ok(src.includes('id="lpJump20Btn"'));
console.log('PASS the feature finder points Jump to 20 percent button at the lpJump20Btn row');
