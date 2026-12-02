const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time in seconds button": "समय सेकंड में कॉपी करें સમય સેકન્ડમાં કૉપિ કરો copy time in seconds button decimal"'));
console.log('PASS Copy time in seconds button has Hindi, Gujarati and romanized finder words');
