const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Ten percent button": ["10 प्रतिशत पर जाएँ बटन", "10 ટકા પર જાઓ બટન"]'));
console.log('PASS Ten percent button has Hindi and Gujarati names');
