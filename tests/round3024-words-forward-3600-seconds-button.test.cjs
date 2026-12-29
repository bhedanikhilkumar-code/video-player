const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 3600 seconds button": "आगे 3600 सेकंड 3600 સેકન્ડ આગળ forward 3600 seconds button"'));
console.log('PASS Forward 3600 seconds button has Hindi, Gujarati and romanized finder words');
