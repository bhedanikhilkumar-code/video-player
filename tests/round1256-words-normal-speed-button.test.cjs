const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Normal speed button": "सामान्य गति સામાન્ય ઝડપ forward 10 button aage"'));
console.log('PASS Normal speed button has Hindi, Gujarati and romanized finder words');
