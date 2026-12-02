const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 80 percent button": "आवाज़ 80 प्रतिशत करें અવાજ 80 ટકા કરો volume 80 percent button"'));
console.log('PASS Volume 80 percent button has Hindi, Gujarati and romanized finder words');
