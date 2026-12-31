const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy network state button", "copy network state button browser media empty idle loading no source clipboard local file", "#lpCopyNetBtn"]'));assert.ok(src.includes('id="lpCopyNetBtn"'));
console.log('PASS the feature finder points Copy network state button at the lpCopyNetBtn row');
