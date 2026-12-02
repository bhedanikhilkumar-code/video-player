const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy aspect ratio button": ["चौड़ाई-ऊँचाई अनुपात कॉपी करें बटन", "પાસા ગુણોત્તર કૉપિ કરો બટન"]'));
console.log('PASS Copy aspect ratio button has Hindi and Gujarati names');
