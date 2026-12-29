const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 720 seconds button": "पीछे 720 सेकंड 720 સેકન્ડ પાછળ back 720 seconds button"'));
console.log('PASS Back 720 seconds button has Hindi, Gujarati and romanized finder words');
