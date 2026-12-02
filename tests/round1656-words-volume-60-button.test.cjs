const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 60 percent button": "आवाज़ 60 प्रतिशत करें અવાજ 60 ટકા કરો volume 60 percent button"'));
console.log('PASS Volume 60 percent button has Hindi, Gujarati and romanized finder words');
