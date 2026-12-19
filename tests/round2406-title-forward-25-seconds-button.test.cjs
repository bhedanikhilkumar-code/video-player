const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 25 seconds button": ["आगे 25 सेकंड बटन", "25 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 25 seconds button has Hindi and Gujarati names');
