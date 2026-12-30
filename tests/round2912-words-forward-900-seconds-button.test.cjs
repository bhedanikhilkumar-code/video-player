const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 900 seconds button": "आगे 900 सेकंड 900 સેકન્ડ આગળ forward 900 seconds button"'));
console.log('PASS Forward 900 seconds button has Hindi, Gujarati and romanized finder words');
