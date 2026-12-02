const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Jump to 55 percent button": ["55 प्रतिशत पर जाएँ बटन", "55 ટકા પર જાઓ બટન"]'));
console.log('PASS Jump to 55 percent button has Hindi and Gujarati names');
