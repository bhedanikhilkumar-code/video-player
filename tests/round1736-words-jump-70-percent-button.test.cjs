const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 70 percent button": "70 प्रतिशत पर जाएँ 70 ટકા પર જાઓ jump 70 percent button"'));
console.log('PASS Jump to 70 percent button has Hindi, Gujarati and romanized finder words');
