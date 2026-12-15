const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 540 seconds button": "आगे 540 सेकंड 540 સેકન્ડ આગળ forward 540 seconds button"'));
console.log('PASS Forward 540 seconds button has Hindi, Gujarati and romanized finder words');
