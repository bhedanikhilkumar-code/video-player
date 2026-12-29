const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy speed button", "copy playback speed button rate clipboard local file", "#lpCopySpeedBtn"]'));assert.ok(src.includes('id="lpCopySpeedBtn"'));
console.log('PASS the feature finder points Copy speed button at the lpCopySpeedBtn row');
