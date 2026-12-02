const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 55 percent button": "आवाज़ 55 प्रतिशत करें અવાજ 55 ટકા કરો volume 55 percent button"'));
console.log('PASS Volume 55 percent button has Hindi, Gujarati and romanized finder words');
