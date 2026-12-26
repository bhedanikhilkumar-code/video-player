const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Play from quarter button": ["चौथाई हिस्से से चलाएँ बटन", "ચોથા ભાગથી ચલાવો બટન"]'));
console.log('PASS Play from quarter button has Hindi and Gujarati names');
