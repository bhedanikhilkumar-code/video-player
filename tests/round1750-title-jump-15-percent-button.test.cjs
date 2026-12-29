const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 15 percent button": ["15 प्रतिशत पर जाएँ बटन", "15 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 15 percent button has Hindi and Gujarati names');
