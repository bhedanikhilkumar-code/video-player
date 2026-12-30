const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 180 seconds button": "पीछे 180 सेकंड 180 સેકન્ડ પાછળ back 180 seconds button"'));
console.log('PASS Back 180 seconds button has Hindi, Gujarati and romanized finder words');
