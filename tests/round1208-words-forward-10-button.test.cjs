const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 10s button": "10 सेकंड आगे 10 સેકન્ડ આગળ forward 10 button aage"'));
console.log('PASS Forward 10s button has Hindi, Gujarati and romanized finder words');
