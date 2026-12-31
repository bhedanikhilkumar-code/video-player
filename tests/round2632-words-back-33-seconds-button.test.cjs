const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 33 seconds button": "पीछे 33 सेकंड 33 સેકન્ડ પાછળ back 33 seconds button"'));
console.log('PASS Back 33 seconds button has Hindi, Gujarati and romanized finder words');
