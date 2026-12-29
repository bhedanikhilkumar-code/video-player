const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.45x button": "गति 3.45x करें ઝડપ 3.45x કરો speed 3.45x button"'));
console.log('PASS Speed 3.45x button has Hindi, Gujarati and romanized finder words');
