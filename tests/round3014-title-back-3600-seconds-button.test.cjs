const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 3600 seconds button": ["पीछे 3600 सेकंड बटन", "3600 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 3600 seconds button has Hindi and Gujarati names');
