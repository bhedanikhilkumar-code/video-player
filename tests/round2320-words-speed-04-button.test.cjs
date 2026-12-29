const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.4x button": "गति 0.4x करें ઝડપ 0.4x કરો speed 0.4x button"'));
console.log('PASS Speed 0.4x button has Hindi, Gujarati and romanized finder words');
