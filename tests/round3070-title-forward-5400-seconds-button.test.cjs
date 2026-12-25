const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 5400 seconds button": ["आगे 5400 सेकंड बटन", "5400 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 5400 seconds button has Hindi and Gujarati names');
