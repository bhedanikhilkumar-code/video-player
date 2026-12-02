const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 80 seconds button": "पीछे 80 सेकंड 80 સેકન્ડ પાછળ back 80 seconds button"'));
console.log('PASS Back 80 seconds button has Hindi, Gujarati and romanized finder words');
