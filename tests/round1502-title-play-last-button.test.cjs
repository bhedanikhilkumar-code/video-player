const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Play last seconds button": ["आख़िरी पल चलाएँ बटन", "છેલ્લી ક્ષણો ચલાવો બટન"]'));
console.log('PASS Play last seconds button has Hindi and Gujarati names');
