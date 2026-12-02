const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 30 percent button": "30 प्रतिशत पर जाएँ 30 ટકા પર જાઓ jump 30 percent button"'));
console.log('PASS Jump to 30 percent button has Hindi, Gujarati and romanized finder words');
