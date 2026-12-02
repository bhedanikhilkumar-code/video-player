const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy time left button": "बचा हुआ समय કૉપિ બાકી સમય copy time left button remaining bacha"'));
console.log('PASS Copy time left button has Hindi, Gujarati and romanized finder words');
