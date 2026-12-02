const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 45 percent button": "45 प्रतिशत पर जाएँ 45 ટકા પર જાઓ jump 45 percent button"'));
console.log('PASS Jump to 45 percent button has Hindi, Gujarati and romanized finder words');
