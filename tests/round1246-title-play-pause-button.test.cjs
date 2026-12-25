const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Play pause button": ["चलाएँ या रोकें बटन", "ચલાવો અથવા રોકો બટન"]'));
console.log('PASS Play pause button has Hindi and Gujarati names');
