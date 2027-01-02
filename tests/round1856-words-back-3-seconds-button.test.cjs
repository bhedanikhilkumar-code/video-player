const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 3 seconds button": "पीछे 3 सेकंड 3 સેકન્ડ પાછળ back 3 seconds button"'));
console.log('PASS Back 3 seconds button has Hindi, Gujarati and romanized finder words');
