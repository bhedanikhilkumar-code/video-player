const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume 90 percent button": "आवाज़ 90 प्रतिशत करें અવાજ 90 ટકા કરો volume 90 percent button"'));
console.log('PASS Volume 90 percent button has Hindi, Gujarati and romanized finder words');
