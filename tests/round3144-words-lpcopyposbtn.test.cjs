const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time and length button": "समय और लंबाई कॉपी करें સમય અને લંબાઈ કૉપિ કરો copy time and length button position total"'));
console.log('PASS Copy time and length button has Hindi, Gujarati and romanized finder words');
