const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Ninety percent button": ["90 प्रतिशत पर जाएँ बटन", "90 ટકા પર જાઓ બટન"]'));
console.log('PASS Ninety percent button has Hindi and Gujarati names');
