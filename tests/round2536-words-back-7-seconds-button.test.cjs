const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 7 seconds button": "पीछे 7 सेकंड 7 સેકન્ડ પાછળ back 7 seconds button"'));
console.log('PASS Back 7 seconds button has Hindi, Gujarati and romanized finder words');
