const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 60 seconds button": "आगे 60 सेकंड 60 સેકન્ડ આગળ forward 60 seconds button"'));
console.log('PASS Forward 60 seconds button has Hindi, Gujarati and romanized finder words');
