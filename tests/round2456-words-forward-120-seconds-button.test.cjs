const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 120 seconds button": "आगे 120 सेकंड 120 સેકન્ડ આગળ forward 120 seconds button"'));
console.log('PASS Forward 120 seconds button has Hindi, Gujarati and romanized finder words');
