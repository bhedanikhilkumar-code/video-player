const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Ten percent button": "10 प्रतिशत पर जाएँ 10 ટકા પર જાઓ ten percent button das"'));
console.log('PASS Ten percent button has Hindi, Gujarati and romanized finder words');
