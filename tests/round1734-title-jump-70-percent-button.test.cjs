const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 70 percent button": ["70 प्रतिशत पर जाएँ बटन", "70 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 70 percent button has Hindi and Gujarati names');
