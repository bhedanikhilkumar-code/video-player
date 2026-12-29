const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 4200 seconds button": "आगे 4200 सेकंड 4200 સેકન્ડ આગળ forward 4200 seconds button"'));
console.log('PASS Forward 4200 seconds button has Hindi, Gujarati and romanized finder words');
