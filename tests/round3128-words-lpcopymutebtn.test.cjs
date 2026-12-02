const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy sound state button": "आवाज़ की स्थिति कॉपी करें અવાજની સ્થિતિ કૉપિ કરો copy sound state button muted"'));
console.log('PASS Copy sound state button has Hindi, Gujarati and romanized finder words');
