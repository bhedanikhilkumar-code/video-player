const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy sound state button": ["आवाज़ की स्थिति कॉपी करें बटन", "અવાજની સ્થિતિ કૉપિ કરો બટન"]'));
console.log('PASS Copy sound state button has Hindi and Gujarati names');
