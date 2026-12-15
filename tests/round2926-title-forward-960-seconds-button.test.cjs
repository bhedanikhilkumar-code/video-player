const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 960 seconds button": ["आगे 960 सेकंड बटन", "960 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 960 seconds button has Hindi and Gujarati names');
