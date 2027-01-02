const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 540 seconds button": ["आगे 540 सेकंड बटन", "540 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 540 seconds button has Hindi and Gujarati names');
