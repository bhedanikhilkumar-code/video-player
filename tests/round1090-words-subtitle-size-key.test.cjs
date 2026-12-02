const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Subtitle size key": "सबटाइटल आकार कुंजी સબટાઇટલ કદ કી subtitle size kunji key captions"'));
console.log('PASS Subtitle size key has Hindi, Gujarati and romanized finder words');
