const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 5s button": "5 सेकंड आगे 5 સેકન્ડ આગળ forward 5 button aage"'));
console.log('PASS Forward 5s button has Hindi, Gujarati and romanized finder words');
