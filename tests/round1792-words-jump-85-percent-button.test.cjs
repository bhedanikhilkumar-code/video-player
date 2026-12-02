const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 85 percent button": "85 प्रतिशत पर जाएँ 85 ટકા પર જાઓ jump 85 percent button"'));
console.log('PASS Jump to 85 percent button has Hindi, Gujarati and romanized finder words');
