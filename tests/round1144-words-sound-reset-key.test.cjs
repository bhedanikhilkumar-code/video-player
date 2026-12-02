const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Sound reset key": "साउंड रीसेट कुंजी સાઉન્ડ રીસેટ કી sound reset kunji key awaaz normal"'));
console.log('PASS Sound reset key has Hindi, Gujarati and romanized finder words');
