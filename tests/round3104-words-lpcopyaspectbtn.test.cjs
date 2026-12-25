const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy aspect ratio button": "चौड़ाई-ऊँचाई अनुपात कॉपी करें પાસા ગુણોત્તર કૉપિ કરો copy aspect ratio button 16:9"'));
console.log('PASS Copy aspect ratio button has Hindi, Gujarati and romanized finder words');
