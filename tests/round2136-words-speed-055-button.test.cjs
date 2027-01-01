const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.55x button": "गति 0.55x करें ઝડપ 0.55x કરો speed 0.55x button"'));
console.log('PASS Speed 0.55x button has Hindi, Gujarati and romanized finder words');
