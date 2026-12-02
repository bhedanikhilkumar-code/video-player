const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Pause at middle button": "बीच में रोकें વચ્ચે રોકો pause middle button"'));
console.log('PASS Pause at middle button has Hindi, Gujarati and romanized finder words');
