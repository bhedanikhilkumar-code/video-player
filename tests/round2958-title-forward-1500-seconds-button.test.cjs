const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 1500 seconds button": ["आगे 1500 सेकंड बटन", "1500 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 1500 seconds button has Hindi and Gujarati names');
