const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 780 seconds button": ["आगे 780 सेकंड बटन", "780 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 780 seconds button has Hindi and Gujarati names');
