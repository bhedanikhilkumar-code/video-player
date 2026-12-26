const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3x button": "गति 3x करें ઝડપ 3x કરો speed 3x button"'));
console.log('PASS Speed 3x button has Hindi, Gujarati and romanized finder words');
