const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Reset sound button": "साउंड रीसेट बटन સાઉન્ડ રીસેટ બટન reset sound button awaaz normal"'));
console.log('PASS Reset sound button has Hindi, Gujarati and romanized finder words');
