const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Three quarters button": "तीन चौथाई पर जाएँ ત્રણ ચતુર્થાંશ પર જાઓ three quarters button teen chauthai"'));
console.log('PASS Three quarters button has Hindi, Gujarati and romanized finder words');
