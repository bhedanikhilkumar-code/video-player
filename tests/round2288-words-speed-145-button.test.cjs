const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.45x button": "गति 1.45x करें ઝડપ 1.45x કરો speed 1.45x button"'));
console.log('PASS Speed 1.45x button has Hindi, Gujarati and romanized finder words');
