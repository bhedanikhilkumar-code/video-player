const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.6x button": "गति 2.6x करें ઝડપ 2.6x કરો speed 2.6x button"'));
console.log('PASS Speed 2.6x button has Hindi, Gujarati and romanized finder words');
