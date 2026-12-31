const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 20 percent button": "20 प्रतिशत पर जाएँ 20 ટકા પર જાઓ jump 20 percent button"'));
console.log('PASS Jump to 20 percent button has Hindi, Gujarati and romanized finder words');
