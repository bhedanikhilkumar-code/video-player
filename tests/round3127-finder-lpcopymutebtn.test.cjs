const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Copy sound state button", "copy sound state button muted sound on volume clipboard local file", "#lpCopyMuteBtn"]'));assert.ok(src.includes('id="lpCopyMuteBtn"'));
console.log('PASS the feature finder points Copy sound state button at the lpCopyMuteBtn row');
