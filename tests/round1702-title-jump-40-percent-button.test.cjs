const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 40 percent button": ["40 प्रतिशत पर जाएँ बटन", "40 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 40 percent button has Hindi and Gujarati names');
