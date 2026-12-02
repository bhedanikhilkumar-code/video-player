const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy volume button": ["आवाज़ का स्तर कॉपी करें बटन", "અવાજનું સ્તર કૉપિ કરો બટન"]'));
console.log('PASS Copy volume button has Hindi and Gujarati names');
