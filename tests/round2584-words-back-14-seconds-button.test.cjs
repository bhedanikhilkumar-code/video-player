const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 14 seconds button": "पीछे 14 सेकंड 14 સેકન્ડ પાછળ back 14 seconds button"'));
console.log('PASS Back 14 seconds button has Hindi, Gujarati and romanized finder words');
