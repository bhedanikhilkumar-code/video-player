const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 35 percent button": "आवाज़ 35 प्रतिशत करें અવાજ 35 ટકા કરો volume 35 percent button"'));
console.log('PASS Volume 35 percent button has Hindi, Gujarati and romanized finder words');
