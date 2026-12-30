const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy loop state button", "copy loop state button practice loop status text clipboard local file", "#lpCopyLoopBtn"]'));assert.ok(src.includes('id="lpCopyLoopBtn"'));
console.log('PASS the feature finder points Copy loop state button at the lpCopyLoopBtn row');
