const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Forward 720 seconds button": ["आगे 720 सेकंड बटन", "720 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 720 seconds button has Hindi and Gujarati names');
