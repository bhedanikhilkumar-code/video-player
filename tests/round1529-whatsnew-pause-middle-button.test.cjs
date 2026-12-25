const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Pause at middle button", "#lpPauseMidBtn")'));
console.log('PASS What is new lists Pause at middle button');
