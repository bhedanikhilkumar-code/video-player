const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"File player keys":\s*\["फ़ाइल प्लेयर की कुंजियाँ",\s*"ફાઇલ પ્લેયર કીઓ"\]/);
console.log('PASS File player keys has Hindi and Gujarati names');
