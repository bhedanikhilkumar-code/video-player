const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 6000 seconds button": ["आगे 6000 सेकंड बटन", "6000 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 6000 seconds button has Hindi and Gujarati names');
