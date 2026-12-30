const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume 85 percent button": "आवाज़ 85 प्रतिशत करें અવાજ 85 ટકા કરો volume 85 percent button"'));
console.log('PASS Volume 85 percent button has Hindi, Gujarati and romanized finder words');
