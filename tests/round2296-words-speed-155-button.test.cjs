const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.55x button": "गति 1.55x करें ઝડપ 1.55x કરો speed 1.55x button"'));
console.log('PASS Speed 1.55x button has Hindi, Gujarati and romanized finder words');
