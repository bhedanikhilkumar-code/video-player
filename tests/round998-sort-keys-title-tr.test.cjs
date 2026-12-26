const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Sort keys":\s*\["क्रम कुंजियाँ",\s*"ગોઠવણ કીઓ"\]/);
console.log('PASS Sort keys has Hindi and Gujarati names');
