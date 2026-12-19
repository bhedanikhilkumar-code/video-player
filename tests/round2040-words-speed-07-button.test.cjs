const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.7x button": "गति 0.7x करें ઝડપ 0.7x કરો speed 0.7x button"'));
console.log('PASS Speed 0.7x button has Hindi, Gujarati and romanized finder words');
