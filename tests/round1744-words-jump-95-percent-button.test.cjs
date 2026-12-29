const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Jump to 95 percent button": "95 प्रतिशत पर जाएँ 95 ટકા પર જાઓ jump 95 percent button"'));
console.log('PASS Jump to 95 percent button has Hindi, Gujarati and romanized finder words');
