const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"File player keys":\s*\["फ़ाइल प्लेयर की कुंजियाँ",\s*"ફાઇલ પ્લેયર કીઓ"\]/);
console.log('PASS File player keys has Hindi and Gujarati names');
