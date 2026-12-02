const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 780 seconds button": "आगे 780 सेकंड 780 સેકન્ડ આગળ forward 780 seconds button"'));
console.log('PASS Forward 780 seconds button has Hindi, Gujarati and romanized finder words');
