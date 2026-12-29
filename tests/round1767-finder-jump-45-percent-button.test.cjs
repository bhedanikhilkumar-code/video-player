const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Jump to 45 percent button", "jump to 45 percent button seek local file", "#lpJump45Btn"]'));assert.ok(src.includes('id="lpJump45Btn"'));
console.log('PASS the feature finder points Jump to 45 percent button at the lpJump45Btn row');
