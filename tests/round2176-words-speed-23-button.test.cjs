const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.3x button": "गति 2.3x करें ઝડપ 2.3x કરો speed 2.3x button"'));
console.log('PASS Speed 2.3x button has Hindi, Gujarati and romanized finder words');
