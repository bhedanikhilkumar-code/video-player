const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed double button": "गति दोगुनी करें ઝડપ બમણી કરો speed double button dugni"'));
console.log('PASS Speed double button has Hindi, Gujarati and romanized finder words');
