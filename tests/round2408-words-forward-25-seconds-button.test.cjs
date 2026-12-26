const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 25 seconds button": "आगे 25 सेकंड 25 સેકન્ડ આગળ forward 25 seconds button"'));
console.log('PASS Forward 25 seconds button has Hindi, Gujarati and romanized finder words');
