const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 3 seconds button": "आगे 3 सेकंड 3 સેકન્ડ આગળ forward 3 seconds button"'));
console.log('PASS Forward 3 seconds button has Hindi, Gujarati and romanized finder words');
