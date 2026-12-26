const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Volume 40 percent button": "आवाज़ 40 प्रतिशत करें અવાજ 40 ટકા કરો volume 40 percent button"'));
console.log('PASS Volume 40 percent button has Hindi, Gujarati and romanized finder words');
