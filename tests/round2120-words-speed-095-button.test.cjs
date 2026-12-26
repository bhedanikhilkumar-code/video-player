const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.95x button": "गति 0.95x करें ઝડપ 0.95x કરો speed 0.95x button"'));
console.log('PASS Speed 0.95x button has Hindi, Gujarati and romanized finder words');
