const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed half button": "गति आधी करें ઝડપ અડધી કરો speed half button aadhi"'));
console.log('PASS Speed half button has Hindi, Gujarati and romanized finder words');
