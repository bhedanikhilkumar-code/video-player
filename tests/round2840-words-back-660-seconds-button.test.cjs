const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 660 seconds button": "पीछे 660 सेकंड 660 સેકન્ડ પાછળ back 660 seconds button"'));
console.log('PASS Back 660 seconds button has Hindi, Gujarati and romanized finder words');
