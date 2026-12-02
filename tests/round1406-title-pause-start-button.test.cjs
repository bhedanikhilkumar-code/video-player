const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Stop button": ["रोकें और शुरू पर जाएँ बटन", "રોકો અને શરૂઆતમાં જાઓ બટન"]'));
console.log('PASS Stop button has Hindi and Gujarati names');
