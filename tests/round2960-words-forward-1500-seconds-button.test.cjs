const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 1500 seconds button": "आगे 1500 सेकंड 1500 સેકન્ડ આગળ forward 1500 seconds button"'));
console.log('PASS Forward 1500 seconds button has Hindi, Gujarati and romanized finder words');
