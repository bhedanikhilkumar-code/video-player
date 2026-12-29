const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Middle button": ["बीच में जाएँ बटन", "વચ્ચે જાઓ બટન"]'));
console.log('PASS Middle button has Hindi and Gujarati names');
