const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.75x button": "गति 3.75x करें ઝડપ 3.75x કરો speed 3.75x button"'));
console.log('PASS Speed 3.75x button has Hindi, Gujarati and romanized finder words');
