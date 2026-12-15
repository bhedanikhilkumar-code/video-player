const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 5s button": "5 सेकंड पीछे 5 સેકન્ડ પાછળ back 5 button peeche"'));
console.log('PASS Back 5s button has Hindi, Gujarati and romanized finder words');
