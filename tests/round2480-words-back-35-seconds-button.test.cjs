const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 35 seconds button": "पीछे 35 सेकंड 35 સેકન્ડ પાછળ back 35 seconds button"'));
console.log('PASS Back 35 seconds button has Hindi, Gujarati and romanized finder words');
