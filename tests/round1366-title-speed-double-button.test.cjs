const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed double button": ["गति दोगुनी करें बटन", "ઝડપ બમણી કરો બટન"]'));
console.log('PASS Speed double button has Hindi and Gujarati names');
