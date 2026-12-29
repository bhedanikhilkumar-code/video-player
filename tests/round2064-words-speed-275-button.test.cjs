const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.75x button": "गति 2.75x करें ઝડપ 2.75x કરો speed 2.75x button"'));
console.log('PASS Speed 2.75x button has Hindi, Gujarati and romanized finder words');
