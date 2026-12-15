const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.95x button": "गति 3.95x करें ઝડપ 3.95x કરો speed 3.95x button"'));
console.log('PASS Speed 3.95x button has Hindi, Gujarati and romanized finder words');
