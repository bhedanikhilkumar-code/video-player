const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 42 seconds button": ["पीछे 42 सेकंड बटन", "42 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 42 seconds button has Hindi and Gujarati names');
