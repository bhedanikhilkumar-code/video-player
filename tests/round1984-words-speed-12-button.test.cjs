const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.2x button": "गति 1.2x करें ઝડપ 1.2x કરો speed 1.2x button"'));
console.log('PASS Speed 1.2x button has Hindi, Gujarati and romanized finder words');
