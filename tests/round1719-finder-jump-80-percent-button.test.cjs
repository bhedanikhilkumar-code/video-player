const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Jump to 80 percent button", "jump to 80 percent button seek local file", "#lpJump80Btn"]'));assert.ok(src.includes('id="lpJump80Btn"'));
console.log('PASS the feature finder points Jump to 80 percent button at the lpJump80Btn row');
