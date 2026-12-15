const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Volume boost keys":\s*\["वॉल्यूम बूस्ट कुंजियाँ",\s*"વૉલ્યુમ બૂસ્ટ કીઓ"\]/);
console.log('PASS Volume boost keys has Hindi and Gujarati names');
