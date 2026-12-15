const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 85 percent button": ["85 प्रतिशत पर जाएँ बटन", "85 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 85 percent button has Hindi and Gujarati names');
