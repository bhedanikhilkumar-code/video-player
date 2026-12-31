const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 600 seconds button": ["आगे 600 सेकंड बटन", "600 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 600 seconds button has Hindi and Gujarati names');
