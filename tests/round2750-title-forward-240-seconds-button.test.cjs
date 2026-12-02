const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 240 seconds button": ["आगे 240 सेकंड बटन", "240 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 240 seconds button has Hindi and Gujarati names');
