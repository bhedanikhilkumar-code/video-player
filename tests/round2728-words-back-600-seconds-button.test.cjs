const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 600 seconds button": "पीछे 600 सेकंड 600 સેકન્ડ પાછળ back 600 seconds button"'));
console.log('PASS Back 600 seconds button has Hindi, Gujarati and romanized finder words');
