const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 65 percent button": "65 प्रतिशत पर जाएँ 65 ટકા પર જાઓ jump 65 percent button"'));
console.log('PASS Jump to 65 percent button has Hindi, Gujarati and romanized finder words');
