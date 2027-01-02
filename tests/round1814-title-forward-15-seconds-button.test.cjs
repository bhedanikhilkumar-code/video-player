const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 15 seconds button": ["आगे 15 सेकंड बटन", "15 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 15 seconds button has Hindi and Gujarati names');
