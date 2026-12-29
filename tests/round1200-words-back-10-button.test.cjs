const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 10s button": "10 सेकंड पीछे 10 સેકન્ડ પાછળ back 10 button peeche"'));
console.log('PASS Back 10s button has Hindi, Gujarati and romanized finder words');
