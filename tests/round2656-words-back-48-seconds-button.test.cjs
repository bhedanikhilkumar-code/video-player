const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 48 seconds button": "पीछे 48 सेकंड 48 સેકન્ડ પાછળ back 48 seconds button"'));
console.log('PASS Back 48 seconds button has Hindi, Gujarati and romanized finder words');
