const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 480 seconds button": "आगे 480 सेकंड 480 સેકન્ડ આગળ forward 480 seconds button"'));
console.log('PASS Forward 480 seconds button has Hindi, Gujarati and romanized finder words');
