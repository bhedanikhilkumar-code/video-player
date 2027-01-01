const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 45 seconds button": ["आगे 45 सेकंड बटन", "45 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 45 seconds button has Hindi and Gujarati names');
