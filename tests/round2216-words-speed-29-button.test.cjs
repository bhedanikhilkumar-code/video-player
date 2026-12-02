const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 2.9x button": "गति 2.9x करें ઝડપ 2.9x કરો speed 2.9x button"'));
console.log('PASS Speed 2.9x button has Hindi, Gujarati and romanized finder words');
