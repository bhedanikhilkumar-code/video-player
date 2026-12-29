const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Back 840 seconds button": ["पीछे 840 सेकंड बटन", "840 સેકન્ડ પાછળ બટન"]'));
console.log('PASS Back 840 seconds button has Hindi and Gujarati names');
