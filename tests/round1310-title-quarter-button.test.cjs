const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Quarter button": ["चौथाई हिस्से पर जाएँ बटन", "ચોથા ભાગ પર જાઓ બટન"]'));
console.log('PASS Quarter button has Hindi and Gujarati names');
