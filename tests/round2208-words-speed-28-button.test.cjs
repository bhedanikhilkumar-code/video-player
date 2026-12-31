const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.8x button": "गति 2.8x करें ઝડપ 2.8x કરો speed 2.8x button"'));
console.log('PASS Speed 2.8x button has Hindi, Gujarati and romanized finder words');
