const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 5 percent button": "5 प्रतिशत पर जाएँ 5 ટકા પર જાઓ jump 5 percent button"'));
console.log('PASS Jump to 5 percent button has Hindi, Gujarati and romanized finder words');
