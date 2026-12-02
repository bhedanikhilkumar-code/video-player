const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy play state button": "प्ले स्थिति कॉपी करें પ્લે સ્થિતિ કૉપિ કરો copy play state button playing paused ended"'));
console.log('PASS Copy play state button has Hindi, Gujarati and romanized finder words');
