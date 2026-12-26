const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Unmute and play button", "#lpUnmuteStartBtn")'));
console.log('PASS What is new lists Unmute and play button');
