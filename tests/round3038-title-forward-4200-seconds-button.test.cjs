const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 4200 seconds button": ["आगे 4200 सेकंड बटन", "4200 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 4200 seconds button has Hindi and Gujarati names');
