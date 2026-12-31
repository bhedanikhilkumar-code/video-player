const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 2400 seconds button": ["आगे 2400 सेकंड बटन", "2400 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 2400 seconds button has Hindi and Gujarati names');
