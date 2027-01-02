const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 840 seconds button": "आगे 840 सेकंड 840 સેકન્ડ આગળ forward 840 seconds button"'));
console.log('PASS Forward 840 seconds button has Hindi, Gujarati and romanized finder words');
