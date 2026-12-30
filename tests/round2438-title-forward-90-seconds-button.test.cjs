const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 90 seconds button": ["आगे 90 सेकंड बटन", "90 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 90 seconds button has Hindi and Gujarati names');
