const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy loop state button": ["लूप स्थिति कॉपी करें बटन", "લૂપ સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy loop state button has Hindi and Gujarati names');
