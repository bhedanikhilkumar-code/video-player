const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 9 seconds button": "पीछे 9 सेकंड 9 સેકન્ડ પાછળ back 9 seconds button"'));
console.log('PASS Back 9 seconds button has Hindi, Gujarati and romanized finder words');
