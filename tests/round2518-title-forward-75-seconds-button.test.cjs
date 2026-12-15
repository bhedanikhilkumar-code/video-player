const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 75 seconds button": ["आगे 75 सेकंड बटन", "75 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 75 seconds button has Hindi and Gujarati names');
