const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 45 seconds button": "पीछे 45 सेकंड 45 સેકન્ડ પાછળ back 45 seconds button"'));
console.log('PASS Back 45 seconds button has Hindi, Gujarati and romanized finder words');
