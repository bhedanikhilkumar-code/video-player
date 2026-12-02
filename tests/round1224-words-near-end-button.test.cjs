const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Near end button": "अंत के पास जाएँ અંત પાસે જાઓ forward 10 button aage"'));
console.log('PASS Near end button has Hindi, Gujarati and romanized finder words');
