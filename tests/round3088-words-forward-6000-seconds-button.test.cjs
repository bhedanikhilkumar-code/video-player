const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 6000 seconds button": "आगे 6000 सेकंड 6000 સેકન્ડ આગળ forward 6000 seconds button"'));
console.log('PASS Forward 6000 seconds button has Hindi, Gujarati and romanized finder words');
