const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 20 seconds button": "आगे 20 सेकंड 20 સેકન્ડ આગળ forward 20 seconds button"'));
console.log('PASS Forward 20 seconds button has Hindi, Gujarati and romanized finder words');
