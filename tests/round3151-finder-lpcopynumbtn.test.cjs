const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy file number button", "copy file number button position in list queue playing clipboard local file", "#lpCopyNumBtn"]'));assert.ok(src.includes('id="lpCopyNumBtn"'));
console.log('PASS the feature finder points Copy file number button at the lpCopyNumBtn row');
