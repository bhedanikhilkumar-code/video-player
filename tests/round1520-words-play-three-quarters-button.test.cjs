const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play from three quarters button": "तीन चौथाई से चलाएँ ત્રણ ચતુર્થાંશથી ચલાવો play three quarters button"'));
console.log('PASS Play from three quarters button has Hindi, Gujarati and romanized finder words');
