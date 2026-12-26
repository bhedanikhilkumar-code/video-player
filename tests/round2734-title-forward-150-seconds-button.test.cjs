const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 150 seconds button": ["आगे 150 सेकंड बटन", "150 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 150 seconds button has Hindi and Gujarati names');
