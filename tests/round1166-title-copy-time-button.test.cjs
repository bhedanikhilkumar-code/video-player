const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time button": ["समय कॉपी बटन", "સમય કૉપિ બટન"]'));
console.log('PASS Copy time button has Hindi and Gujarati names');
