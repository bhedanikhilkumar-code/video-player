const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Sound preset key": "साउंड प्रीसेट कुंजी સાઉન્ડ પ્રીસેટ કી sound preset kunji key equalizer"'));
console.log('PASS Sound preset key has Hindi, Gujarati and romanized finder words');
