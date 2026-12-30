const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Slow down button", "#lpSpeedDownBtn")'));
console.log('PASS What is new lists Slow down button');
