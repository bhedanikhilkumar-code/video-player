const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play from middle button": "बीच से चलाएँ વચ્ચેથી ચલાવો play middle button"'));
console.log('PASS Play from middle button has Hindi, Gujarati and romanized finder words');
