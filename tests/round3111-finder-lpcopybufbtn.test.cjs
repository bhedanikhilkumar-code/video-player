const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy buffered time button", "copy buffered time button loaded seconds download progress clipboard local file", "#lpCopyBufBtn"]'));assert.ok(src.includes('id="lpCopyBufBtn"'));
console.log('PASS the feature finder points Copy buffered time button at the lpCopyBufBtn row');
