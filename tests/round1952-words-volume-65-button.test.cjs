const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume 65 percent button": "आवाज़ 65 प्रतिशत करें અવાજ 65 ટકા કરો volume 65 percent button"'));
console.log('PASS Volume 65 percent button has Hindi, Gujarati and romanized finder words');
