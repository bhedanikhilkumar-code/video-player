const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 60 seconds button": "पीछे 60 सेकंड 60 સેકન્ડ પાછળ back 60 seconds button"'));
console.log('PASS Back 60 seconds button has Hindi, Gujarati and romanized finder words');
