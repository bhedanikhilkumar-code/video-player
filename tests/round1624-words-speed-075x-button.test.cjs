const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Speed 0.75x button": "गति 0.75x करें ઝડપ 0.75x કરો speed 0.75x button"'));
console.log('PASS Speed 0.75x button has Hindi, Gujarati and romanized finder words');
