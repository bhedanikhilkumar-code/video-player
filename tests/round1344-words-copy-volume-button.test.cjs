const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy volume button": "आवाज़ का स्तर કૉપિ અવાજનું સ્તર copy volume button awaaz"'));
console.log('PASS Copy volume button has Hindi, Gujarati and romanized finder words');
