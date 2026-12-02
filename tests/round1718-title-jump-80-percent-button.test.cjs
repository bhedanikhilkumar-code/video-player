const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 80 percent button": ["80 प्रतिशत पर जाएँ बटन", "80 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 80 percent button has Hindi and Gujarati names');
