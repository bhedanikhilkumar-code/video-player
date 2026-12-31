const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Mute button", "#lpMuteBtn")'));
console.log('PASS What is new lists Mute button');
