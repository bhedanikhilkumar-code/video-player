const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 15 percent button": "आवाज़ 15 प्रतिशत करें અવાજ 15 ટકા કરો volume 15 percent button"'));
console.log('PASS Volume 15 percent button has Hindi, Gujarati and romanized finder words');
