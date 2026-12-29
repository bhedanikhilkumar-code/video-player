const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 22 seconds button": "पीछे 22 सेकंड 22 સેકન્ડ પાછળ back 22 seconds button"'));
console.log('PASS Back 22 seconds button has Hindi, Gujarati and romanized finder words');
