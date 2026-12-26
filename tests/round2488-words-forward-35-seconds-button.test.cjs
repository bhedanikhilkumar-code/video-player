const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 35 seconds button": "आगे 35 सेकंड 35 સેકન્ડ આગળ forward 35 seconds button"'));
console.log('PASS Forward 35 seconds button has Hindi, Gujarati and romanized finder words');
