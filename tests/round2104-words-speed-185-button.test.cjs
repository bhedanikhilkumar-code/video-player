const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.85x button": "गति 1.85x करें ઝડપ 1.85x કરો speed 1.85x button"'));
console.log('PASS Speed 1.85x button has Hindi, Gujarati and romanized finder words');
