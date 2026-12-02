const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Volume full button": "आवाज़ पूरी करें અવાજ પૂરો કરો volume full button poori"'));
console.log('PASS Volume full button has Hindi, Gujarati and romanized finder words');
