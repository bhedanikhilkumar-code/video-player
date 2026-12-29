const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 4800 seconds button": "पीछे 4800 सेकंड 4800 સેકન્ડ પાછળ back 4800 seconds button"'));
console.log('PASS Back 4800 seconds button has Hindi, Gujarati and romanized finder words');
