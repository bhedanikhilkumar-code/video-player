const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy name button", "copy file name button clipboard filename title local file", "#lpCopyNameBtn"]'));assert.ok(src.includes('id="lpCopyNameBtn"'));
console.log('PASS the feature finder points Copy name button at the lpCopyNameBtn row');
