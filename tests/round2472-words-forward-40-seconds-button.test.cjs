const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 40 seconds button": "आगे 40 सेकंड 40 સેકન્ડ આગળ forward 40 seconds button"'));
console.log('PASS Forward 40 seconds button has Hindi, Gujarati and romanized finder words');
