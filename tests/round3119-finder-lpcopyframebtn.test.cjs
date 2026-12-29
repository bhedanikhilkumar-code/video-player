const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy frame number button", "copy frame number button frame count fps current time clipboard local file", "#lpCopyFrameBtn"]'));assert.ok(src.includes('id="lpCopyFrameBtn"'));
console.log('PASS the feature finder points Copy frame number button at the lpCopyFrameBtn row');
