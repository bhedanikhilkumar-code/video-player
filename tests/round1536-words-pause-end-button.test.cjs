const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Pause near end button": "अंत के पास रोकें અંત પાસે રોકો pause end button"'));
console.log('PASS Pause near end button has Hindi, Gujarati and romanized finder words');
