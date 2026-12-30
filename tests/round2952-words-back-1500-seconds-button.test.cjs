const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1500 seconds button": "पीछे 1500 सेकंड 1500 સેકન્ડ પાછળ back 1500 seconds button"'));
console.log('PASS Back 1500 seconds button has Hindi, Gujarati and romanized finder words');
