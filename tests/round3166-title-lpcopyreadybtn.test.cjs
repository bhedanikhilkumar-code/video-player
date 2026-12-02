const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy ready state button": ["तैयार स्थिति कॉपी करें बटन", "તૈયાર સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy ready state button has Hindi and Gujarati names');
