const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Stop button": "रोकें और शुरू पर जाएँ રોકો અને શરૂઆતમાં જાઓ stop button rokein"'));
console.log('PASS Stop button has Hindi, Gujarati and romanized finder words');
