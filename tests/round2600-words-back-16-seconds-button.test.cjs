const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 16 seconds button": "पीछे 16 सेकंड 16 સેકન્ડ પાછળ back 16 seconds button"'));
console.log('PASS Back 16 seconds button has Hindi, Gujarati and romanized finder words');
