const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 4 seconds button": "पीछे 4 सेकंड 4 સેકન્ડ પાછળ back 4 seconds button"'));
console.log('PASS Back 4 seconds button has Hindi, Gujarati and romanized finder words');
