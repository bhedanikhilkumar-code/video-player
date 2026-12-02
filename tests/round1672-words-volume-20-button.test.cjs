const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 20 percent button": "आवाज़ 20 प्रतिशत करें અવાજ 20 ટકા કરો volume 20 percent button"'));
console.log('PASS Volume 20 percent button has Hindi, Gujarati and romanized finder words');
