const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 660 seconds button": ["आगे 660 सेकंड बटन", "660 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 660 seconds button has Hindi and Gujarati names');
