const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 6 seconds button": "पीछे 6 सेकंड 6 સેકન્ડ પાછળ back 6 seconds button"'));
console.log('PASS Back 6 seconds button has Hindi, Gujarati and romanized finder words');
