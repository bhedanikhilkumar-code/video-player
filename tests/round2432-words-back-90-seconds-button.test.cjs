const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 90 seconds button": "पीछे 90 सेकंड 90 સેકન્ડ પાછળ back 90 seconds button"'));
console.log('PASS Back 90 seconds button has Hindi, Gujarati and romanized finder words');
