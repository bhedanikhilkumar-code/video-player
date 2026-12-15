const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 35 seconds button": ["पीछे 35 सेकंड बटन", "35 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 35 seconds button has Hindi and Gujarati names');
