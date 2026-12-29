const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 420 seconds button": "पीछे 420 सेकंड 420 સેકન્ડ પાછળ back 420 seconds button"'));
console.log('PASS Back 420 seconds button has Hindi, Gujarati and romanized finder words');
