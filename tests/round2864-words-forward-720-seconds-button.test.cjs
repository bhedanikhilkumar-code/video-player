const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 720 seconds button": "आगे 720 सेकंड 720 સેકન્ડ આગળ forward 720 seconds button"'));
console.log('PASS Forward 720 seconds button has Hindi, Gujarati and romanized finder words');
