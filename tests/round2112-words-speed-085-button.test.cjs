const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 0.85x button": "गति 0.85x करें ઝડપ 0.85x કરો speed 0.85x button"'));
console.log('PASS Speed 0.85x button has Hindi, Gujarati and romanized finder words');
