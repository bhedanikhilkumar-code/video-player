const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy error state button": ["त्रुटि स्थिति कॉपी करें बटन", "ભૂલ સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy error state button has Hindi and Gujarati names');
