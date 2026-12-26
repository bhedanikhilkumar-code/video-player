const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.8x button": "गति 0.8x करें ઝડપ 0.8x કરો speed 0.8x button"'));
console.log('PASS Speed 0.8x button has Hindi, Gujarati and romanized finder words');
