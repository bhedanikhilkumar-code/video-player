const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.75x button": "गति 0.75x करें ઝડપ 0.75x કરો speed 0.75x button"'));
console.log('PASS Speed 0.75x button has Hindi, Gujarati and romanized finder words');
