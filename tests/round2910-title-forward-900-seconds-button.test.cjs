const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 900 seconds button": ["आगे 900 सेकंड बटन", "900 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 900 seconds button has Hindi and Gujarati names');
