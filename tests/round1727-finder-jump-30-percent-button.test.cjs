const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Jump to 30 percent button", "jump to 30 percent button seek local file", "#lpJump30Btn"]'));assert.ok(src.includes('id="lpJump30Btn"'));
console.log('PASS the feature finder points Jump to 30 percent button at the lpJump30Btn row');
