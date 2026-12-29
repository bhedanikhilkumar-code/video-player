const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 5400 seconds button": "आगे 5400 सेकंड 5400 સેકન્ડ આગળ forward 5400 seconds button"'));
console.log('PASS Forward 5400 seconds button has Hindi, Gujarati and romanized finder words');
