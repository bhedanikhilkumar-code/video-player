const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 45 seconds button": "आगे 45 सेकंड 45 સેકન્ડ આગળ forward 45 seconds button"'));
console.log('PASS Forward 45 seconds button has Hindi, Gujarati and romanized finder words');
