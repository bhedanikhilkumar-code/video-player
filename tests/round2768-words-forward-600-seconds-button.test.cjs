const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 600 seconds button": "आगे 600 सेकंड 600 સેકન્ડ આગળ forward 600 seconds button"'));
console.log('PASS Forward 600 seconds button has Hindi, Gujarati and romanized finder words');
