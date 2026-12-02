const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 3600 seconds button": "पीछे 3600 सेकंड 3600 સેકન્ડ પાછળ back 3600 seconds button"'));
console.log('PASS Back 3600 seconds button has Hindi, Gujarati and romanized finder words');
