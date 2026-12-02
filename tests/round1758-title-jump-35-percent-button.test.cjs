const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 35 percent button": ["35 प्रतिशत पर जाएँ बटन", "35 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 35 percent button has Hindi and Gujarati names');
