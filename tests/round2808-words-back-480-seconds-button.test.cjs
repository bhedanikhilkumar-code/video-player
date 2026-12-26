const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 480 seconds button": "पीछे 480 सेकंड 480 સેકન્ડ પાછળ back 480 seconds button"'));
console.log('PASS Back 480 seconds button has Hindi, Gujarati and romanized finder words');
