const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.3x button": "गति 1.3x करें ઝડપ 1.3x કરો speed 1.3x button"'));
console.log('PASS Speed 1.3x button has Hindi, Gujarati and romanized finder words');
