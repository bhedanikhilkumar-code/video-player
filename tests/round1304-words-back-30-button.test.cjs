const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Back 30s button": "30 सेकंड पीछे 30 સેકન્ડ પાછળ back 30 button peeche"'));
console.log('PASS Back 30s button has Hindi, Gujarati and romanized finder words');
