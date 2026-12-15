const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 600 seconds button": ["पीछे 600 सेकंड बटन", "600 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 600 seconds button has Hindi and Gujarati names');
