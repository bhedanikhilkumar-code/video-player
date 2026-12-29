const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 65 percent button": ["65 प्रतिशत पर जाएँ बटन", "65 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 65 percent button has Hindi and Gujarati names');
