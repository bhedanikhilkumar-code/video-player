const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 660 seconds button": "आगे 660 सेकंड 660 સેકન્ડ આગળ forward 660 seconds button"'));
console.log('PASS Forward 660 seconds button has Hindi, Gujarati and romanized finder words');
