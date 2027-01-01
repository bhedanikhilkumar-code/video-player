const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 48 seconds button": ["पीछे 48 सेकंड बटन", "48 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 48 seconds button has Hindi and Gujarati names');
