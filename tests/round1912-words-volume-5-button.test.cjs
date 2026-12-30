const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume 5 percent button": "आवाज़ 5 प्रतिशत करें અવાજ 5 ટકા કરો volume 5 percent button"'));
console.log('PASS Volume 5 percent button has Hindi, Gujarati and romanized finder words');
