const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 240 seconds button": "आगे 240 सेकंड 240 સેકન્ડ આગળ forward 240 seconds button"'));
console.log('PASS Forward 240 seconds button has Hindi, Gujarati and romanized finder words');
