const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"Sort keys":\s*\["क्रम कुंजियाँ",\s*"ગોઠવણ કીઓ"\]/);
console.log('PASS Sort keys has Hindi and Gujarati names');
