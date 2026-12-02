const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 95 percent button": "आवाज़ 95 प्रतिशत करें અવાજ 95 ટકા કરો volume 95 percent button"'));
console.log('PASS Volume 95 percent button has Hindi, Gujarati and romanized finder words');
