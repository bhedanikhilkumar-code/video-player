const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 540 seconds button": "पीछे 540 सेकंड 540 સેકન્ડ પાછળ back 540 seconds button"'));
console.log('PASS Back 540 seconds button has Hindi, Gujarati and romanized finder words');
