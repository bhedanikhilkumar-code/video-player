const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 13 seconds button": "पीछे 13 सेकंड 13 સેકન્ડ પાછળ back 13 seconds button"'));
console.log('PASS Back 13 seconds button has Hindi, Gujarati and romanized finder words');
