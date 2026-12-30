const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 20 seconds button": ["आगे 20 सेकंड बटन", "20 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 20 seconds button has Hindi and Gujarati names');
