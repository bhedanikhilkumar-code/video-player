const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 4x button": "गति 4x करें ઝડપ 4x કરો speed 4x button"'));
console.log('PASS Speed 4x button has Hindi, Gujarati and romanized finder words');
