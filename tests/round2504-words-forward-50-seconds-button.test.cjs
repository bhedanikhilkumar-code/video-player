const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 50 seconds button": "आगे 50 सेकंड 50 સેકન્ડ આગળ forward 50 seconds button"'));
console.log('PASS Forward 50 seconds button has Hindi, Gujarati and romanized finder words');
