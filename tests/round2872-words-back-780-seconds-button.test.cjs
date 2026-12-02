const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 780 seconds button": "पीछे 780 सेकंड 780 સેકન્ડ પાછળ back 780 seconds button"'));
console.log('PASS Back 780 seconds button has Hindi, Gujarati and romanized finder words');
