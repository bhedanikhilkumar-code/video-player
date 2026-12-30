const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Stop button", "#lpPauseStartBtn")'));
console.log('PASS What is new lists Stop button');
