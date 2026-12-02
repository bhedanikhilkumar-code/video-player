const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Subtitle sync reset key": "सबटाइटल सिंक रीसेट कुंजी સબટાઇટલ સિંક રીસેટ કી subtitle sync reset kunji key captions timing"'));
console.log('PASS Subtitle sync reset key has Hindi, Gujarati and romanized finder words');
