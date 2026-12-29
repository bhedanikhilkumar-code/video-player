const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume 30 percent button": "आवाज़ 30 प्रतिशत करें અવાજ 30 ટકા કરો volume 30 percent button"'));
console.log('PASS Volume 30 percent button has Hindi, Gujarati and romanized finder words');
