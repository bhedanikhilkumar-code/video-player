const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 5400 seconds button": "पीछे 5400 सेकंड 5400 સેકન્ડ પાછળ back 5400 seconds button"'));
console.log('PASS Back 5400 seconds button has Hindi, Gujarati and romanized finder words');
