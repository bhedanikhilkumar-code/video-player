const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 15 seconds button": "आगे 15 सेकंड 15 સેકન્ડ આગળ forward 15 seconds button"'));
console.log('PASS Forward 15 seconds button has Hindi, Gujarati and romanized finder words');
