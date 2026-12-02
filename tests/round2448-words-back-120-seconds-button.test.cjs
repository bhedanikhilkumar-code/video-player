const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 120 seconds button": "पीछे 120 सेकंड 120 સેકન્ડ પાછળ back 120 seconds button"'));
console.log('PASS Back 120 seconds button has Hindi, Gujarati and romanized finder words');
