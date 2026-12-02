const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 55 seconds button": "पीछे 55 सेकंड 55 સેકન્ડ પાછળ back 55 seconds button"'));
console.log('PASS Back 55 seconds button has Hindi, Gujarati and romanized finder words');
