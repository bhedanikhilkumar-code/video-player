const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 60 seconds button": ["आगे 60 सेकंड बटन", "60 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 60 seconds button has Hindi and Gujarati names');
