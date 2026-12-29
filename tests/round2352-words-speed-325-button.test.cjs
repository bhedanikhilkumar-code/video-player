const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.25x button": "गति 3.25x करें ઝડપ 3.25x કરો speed 3.25x button"'));
console.log('PASS Speed 3.25x button has Hindi, Gujarati and romanized finder words');
