const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 1200 seconds button": "आगे 1200 सेकंड 1200 સેકન્ડ આગળ forward 1200 seconds button"'));
console.log('PASS Forward 1200 seconds button has Hindi, Gujarati and romanized finder words');
