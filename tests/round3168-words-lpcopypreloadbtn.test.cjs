const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy preload setting button": "प्रीलोड सेटिंग कॉपी करें પ્રીલોડ સેટિંગ કૉપિ કરો copy preload setting button player preload auto metadata"'));
console.log('PASS Copy preload setting button has Hindi, Gujarati and romanized finder words');
