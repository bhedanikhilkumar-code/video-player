const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Three quarters button": ["तीन चौथाई पर जाएँ बटन", "ત્રણ ચતુર્થાંશ પર જાઓ બટન"]'));
console.log('PASS Three quarters button has Hindi and Gujarati names');
