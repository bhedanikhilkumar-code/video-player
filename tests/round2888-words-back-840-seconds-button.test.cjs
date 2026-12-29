const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 840 seconds button": "पीछे 840 सेकंड 840 સેકન્ડ પાછળ back 840 seconds button"'));
console.log('PASS Back 840 seconds button has Hindi, Gujarati and romanized finder words');
