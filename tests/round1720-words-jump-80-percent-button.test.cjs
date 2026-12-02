const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 80 percent button": "80 प्रतिशत पर जाएँ 80 ટકા પર જાઓ jump 80 percent button"'));
console.log('PASS Jump to 80 percent button has Hindi, Gujarati and romanized finder words');
