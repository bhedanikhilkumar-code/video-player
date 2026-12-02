const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Forward 300 seconds button": "आगे 300 सेकंड 300 સેકન્ડ આગળ forward 300 seconds button"'));
console.log('PASS Forward 300 seconds button has Hindi, Gujarati and romanized finder words');
