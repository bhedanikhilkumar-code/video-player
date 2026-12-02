const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 840 seconds button": ["आगे 840 सेकंड बटन", "840 સેકન્ડ આગળ બટન"]'));
console.log('PASS Forward 840 seconds button has Hindi and Gujarati names');
