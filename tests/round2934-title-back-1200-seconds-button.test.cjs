const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 1200 seconds button": ["पीछे 1200 सेकंड बटन", "1200 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 1200 seconds button has Hindi and Gujarati names');
