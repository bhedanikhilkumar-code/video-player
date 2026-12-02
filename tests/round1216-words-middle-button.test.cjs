const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Middle button": "बीच में जाएँ વચ્ચે જાઓ forward 10 button aage"'));
console.log('PASS Middle button has Hindi, Gujarati and romanized finder words');
