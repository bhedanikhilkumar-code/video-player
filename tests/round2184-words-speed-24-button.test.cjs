const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.4x button": "गति 2.4x करें ઝડપ 2.4x કરો speed 2.4x button"'));
console.log('PASS Speed 2.4x button has Hindi, Gujarati and romanized finder words');
