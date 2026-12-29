const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 300 seconds button": "पीछे 300 सेकंड 300 સેકન્ડ પાછળ back 300 seconds button"'));
console.log('PASS Back 300 seconds button has Hindi, Gujarati and romanized finder words');
