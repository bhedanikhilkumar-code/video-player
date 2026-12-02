const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 60 percent button": "60 प्रतिशत पर जाएँ 60 ટકા પર જાઓ jump 60 percent button"'));
console.log('PASS Jump to 60 percent button has Hindi, Gujarati and romanized finder words');
