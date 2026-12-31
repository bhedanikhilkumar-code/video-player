const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.2x button": "गति 3.2x करें ઝડપ 3.2x કરો speed 3.2x button"'));
console.log('PASS Speed 3.2x button has Hindi, Gujarati and romanized finder words');
