const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy end time button": "कुल अवधि કૉપિ કુલ સમયગાળો copy end time button"'));
console.log('PASS Copy end time button has Hindi, Gujarati and romanized finder words');
