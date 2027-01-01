const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 150 seconds button": ["पीछे 150 सेकंड बटन", "150 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 150 seconds button has Hindi and Gujarati names');
