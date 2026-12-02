const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy frame number button": "फ़्रेम नंबर कॉपी करें ફ્રેમ નંબર કૉપિ કરો copy frame number button fps"'));
console.log('PASS Copy frame number button has Hindi, Gujarati and romanized finder words');
