const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy percent left button", "copy percent left button remaining progress clipboard local file", "#lpCopyLeftPctBtn"]'));assert.ok(src.includes('id="lpCopyLeftPctBtn"'));
console.log('PASS the feature finder points Copy percent left button at the lpCopyLeftPctBtn row');
