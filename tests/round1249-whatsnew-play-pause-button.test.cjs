const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Play pause button", "#lpPlayPauseBtn")'));
console.log('PASS What is new lists Play pause button');
