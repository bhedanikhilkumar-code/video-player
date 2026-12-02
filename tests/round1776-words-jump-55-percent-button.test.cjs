const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 55 percent button": "55 प्रतिशत पर जाएँ 55 ટકા પર જાઓ jump 55 percent button"'));
console.log('PASS Jump to 55 percent button has Hindi, Gujarati and romanized finder words');
