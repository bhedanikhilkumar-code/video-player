const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy volume button", "copy volume level button percent loudness clipboard local file", "#lpCopyVolBtn"]'));assert.ok(src.includes('id="lpCopyVolBtn"'));
console.log('PASS the feature finder points Copy volume button at the lpCopyVolBtn row');
