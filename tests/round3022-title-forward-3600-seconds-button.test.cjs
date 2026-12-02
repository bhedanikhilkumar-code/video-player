const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 3600 seconds button": ["आगे 3600 सेकंड बटन", "3600 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 3600 seconds button has Hindi and Gujarati names');
