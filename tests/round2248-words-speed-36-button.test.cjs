const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.6x button": "गति 3.6x करें ઝડપ 3.6x કરો speed 3.6x button"'));
console.log('PASS Speed 3.6x button has Hindi, Gujarati and romanized finder words');
