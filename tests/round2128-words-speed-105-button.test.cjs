const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.05x button": "गति 1.05x करें ઝડપ 1.05x કરો speed 1.05x button"'));
console.log('PASS Speed 1.05x button has Hindi, Gujarati and romanized finder words');
