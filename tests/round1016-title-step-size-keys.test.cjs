const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Step size keys": ["स्टेप आकार कुंजियाँ", "સ્ટેપ કદ કીઓ"]'));
console.log('PASS Step size keys has Hindi and Gujarati names');
