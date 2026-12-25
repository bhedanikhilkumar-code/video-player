const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.15x button": "गति 1.15x करें ઝડપ 1.15x કરો speed 1.15x button"'));
console.log('PASS Speed 1.15x button has Hindi, Gujarati and romanized finder words');
