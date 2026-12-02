const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play last seconds button": "आख़िरी पल चलाएँ છેલ્લી ક્ષણો ચલાવો play last button"'));
console.log('PASS Play last seconds button has Hindi, Gujarati and romanized finder words');
