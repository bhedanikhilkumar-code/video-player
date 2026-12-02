const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume three quarters button": "आवाज़ तीन चौथाई करें અવાજ ત્રણ ચતુર્થાંશ કરો volume three quarters button"'));
console.log('PASS Volume three quarters button has Hindi, Gujarati and romanized finder words');
