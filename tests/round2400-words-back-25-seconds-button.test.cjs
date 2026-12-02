const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 25 seconds button": "पीछे 25 सेकंड 25 સેકન્ડ પાછળ back 25 seconds button"'));
console.log('PASS Back 25 seconds button has Hindi, Gujarati and romanized finder words');
