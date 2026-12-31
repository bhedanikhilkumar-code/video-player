const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 150 seconds button": "आगे 150 सेकंड 150 સેકન્ડ આગળ forward 150 seconds button"'));
console.log('PASS Forward 150 seconds button has Hindi, Gujarati and romanized finder words');
