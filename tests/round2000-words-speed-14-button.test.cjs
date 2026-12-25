const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.4x button": "गति 1.4x करें ઝડપ 1.4x કરો speed 1.4x button"'));
console.log('PASS Speed 1.4x button has Hindi, Gujarati and romanized finder words');
