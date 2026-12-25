const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.6x button": "गति 0.6x करें ઝડપ 0.6x કરો speed 0.6x button"'));
console.log('PASS Speed 0.6x button has Hindi, Gujarati and romanized finder words');
