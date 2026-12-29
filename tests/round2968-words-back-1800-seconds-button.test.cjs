const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1800 seconds button": "पीछे 1800 सेकंड 1800 સેકન્ડ પાછળ back 1800 seconds button"'));
console.log('PASS Back 1800 seconds button has Hindi, Gujarati and romanized finder words');
