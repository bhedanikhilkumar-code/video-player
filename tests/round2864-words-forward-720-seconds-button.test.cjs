const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 720 seconds button": "आगे 720 सेकंड 720 સેકન્ડ આગળ forward 720 seconds button"'));
console.log('PASS Forward 720 seconds button has Hindi, Gujarati and romanized finder words');
