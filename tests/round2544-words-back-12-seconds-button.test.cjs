const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 12 seconds button": "पीछे 12 सेकंड 12 સેકન્ડ પાછળ back 12 seconds button"'));
console.log('PASS Back 12 seconds button has Hindi, Gujarati and romanized finder words');
