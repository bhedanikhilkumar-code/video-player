const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 960 seconds button": "पीछे 960 सेकंड 960 સેકન્ડ પાછળ back 960 seconds button"'));
console.log('PASS Back 960 seconds button has Hindi, Gujarati and romanized finder words');
