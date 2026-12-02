const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 8 seconds button": "पीछे 8 सेकंड 8 સેકન્ડ પાછળ back 8 seconds button"'));
console.log('PASS Back 8 seconds button has Hindi, Gujarati and romanized finder words');
