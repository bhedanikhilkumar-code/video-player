const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Jump to 65 percent button", "jump to 65 percent button seek local file", "#lpJump65Btn"]'));assert.ok(src.includes('id="lpJump65Btn"'));
console.log('PASS the feature finder points Jump to 65 percent button at the lpJump65Btn row');
