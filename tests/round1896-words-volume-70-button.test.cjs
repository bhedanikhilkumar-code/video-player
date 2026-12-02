const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 70 percent button": "आवाज़ 70 प्रतिशत करें અવાજ 70 ટકા કરો volume 70 percent button"'));
console.log('PASS Volume 70 percent button has Hindi, Gujarati and romanized finder words');
