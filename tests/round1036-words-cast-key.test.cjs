const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Cast key": "कास्ट कुंजी કાસ્ટ કી cast kunji key tv screen"'));
console.log('PASS Cast key has Hindi, Gujarati and romanized finder words');
