const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 4800 seconds button": "आगे 4800 सेकंड 4800 સેકન્ડ આગળ forward 4800 seconds button"'));
console.log('PASS Forward 4800 seconds button has Hindi, Gujarati and romanized finder words');
