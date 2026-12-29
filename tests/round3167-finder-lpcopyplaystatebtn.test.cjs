const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy play state button", "copy play state button playing paused ended one word clipboard local file", "#lpCopyPlayStateBtn"]'));assert.ok(src.includes('id="lpCopyPlayStateBtn"'));
console.log('PASS the feature finder points Copy play state button at the lpCopyPlayStateBtn row');
