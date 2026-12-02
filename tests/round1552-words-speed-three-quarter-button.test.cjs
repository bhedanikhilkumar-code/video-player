const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed three quarters button": "गति तीन चौथाई करें ઝડપ ત્રણ ચતુર્થાંશ કરો speed three quarters button"'));
console.log('PASS Speed three quarters button has Hindi, Gujarati and romanized finder words');
