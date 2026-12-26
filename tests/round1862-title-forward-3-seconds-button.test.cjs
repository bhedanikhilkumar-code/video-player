const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 3 seconds button": ["आगे 3 सेकंड बटन", "3 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 3 seconds button has Hindi and Gujarati names');
