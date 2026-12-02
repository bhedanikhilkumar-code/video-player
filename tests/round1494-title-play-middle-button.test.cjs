const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play from middle button": ["बीच से चलाएँ बटन", "વચ્ચેથી ચલાવો બટન"]'));
console.log('PASS Play from middle button has Hindi and Gujarati names');
