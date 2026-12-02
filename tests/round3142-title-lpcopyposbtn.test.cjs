const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time and length button": ["समय और लंबाई कॉपी करें बटन", "સમય અને લંબાઈ કૉપિ કરો બટન"]'));
console.log('PASS Copy time and length button has Hindi and Gujarati names');
