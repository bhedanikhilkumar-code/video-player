const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Ninety percent button": "90 प्रतिशत पर जाएँ 90 ટકા પર જાઓ ninety percent button nabbe"'));
console.log('PASS Ninety percent button has Hindi, Gujarati and romanized finder words');
