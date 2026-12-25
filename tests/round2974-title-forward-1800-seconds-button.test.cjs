const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 1800 seconds button": ["आगे 1800 सेकंड बटन", "1800 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 1800 seconds button has Hindi and Gujarati names');
