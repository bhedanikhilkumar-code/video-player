const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed triple button": ["गति तिगुनी करें बटन", "ઝડપ ત્રણ ગણી કરો બટન"]'));
console.log('PASS Speed triple button has Hindi and Gujarati names');
