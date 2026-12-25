const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1200 seconds button": "पीछे 1200 सेकंड 1200 સેકન્ડ પાછળ back 1200 seconds button"'));
console.log('PASS Back 1200 seconds button has Hindi, Gujarati and romanized finder words');
