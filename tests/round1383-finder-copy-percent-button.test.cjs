const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy percent button", "copy progress percent button how far position clipboard local file", "#lpCopyPctBtn"]'));assert.ok(src.includes('id="lpCopyPctBtn"'));
console.log('PASS the feature finder points Copy percent button at the lpCopyPctBtn row');
