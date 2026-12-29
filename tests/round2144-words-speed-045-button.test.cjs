const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.45x button": "गति 0.45x करें ઝડપ 0.45x કરો speed 0.45x button"'));
console.log('PASS Speed 0.45x button has Hindi, Gujarati and romanized finder words');
