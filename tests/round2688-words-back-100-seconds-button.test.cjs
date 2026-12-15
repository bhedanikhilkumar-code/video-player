const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 100 seconds button": "पीछे 100 सेकंड 100 સેકન્ડ પાછળ back 100 seconds button"'));
console.log('PASS Back 100 seconds button has Hindi, Gujarati and romanized finder words');
