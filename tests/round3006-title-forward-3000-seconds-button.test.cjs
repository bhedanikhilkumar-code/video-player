const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 3000 seconds button": ["आगे 3000 सेकंड बटन", "3000 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 3000 seconds button has Hindi and Gujarati names');
