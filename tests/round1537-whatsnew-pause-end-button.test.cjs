const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Pause near end button", "#lpPauseEndBtn")'));
console.log('PASS What is new lists Pause near end button');
