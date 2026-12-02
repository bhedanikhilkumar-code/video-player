const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 10 percent button": "आवाज़ 10 प्रतिशत करें અવાજ 10 ટકા કરો volume 10 percent button"'));
console.log('PASS Volume 10 percent button has Hindi, Gujarati and romanized finder words');
