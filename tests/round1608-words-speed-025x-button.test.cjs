const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.25x button": "गति 0.25x करें ઝડપ 0.25x કરો speed 0.25x button"'));
console.log('PASS Speed 0.25x button has Hindi, Gujarati and romanized finder words');
