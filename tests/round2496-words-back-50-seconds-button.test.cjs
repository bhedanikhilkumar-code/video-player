const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 50 seconds button": "पीछे 50 सेकंड 50 સેકન્ડ પાછળ back 50 seconds button"'));
console.log('PASS Back 50 seconds button has Hindi, Gujarati and romanized finder words');
