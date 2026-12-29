const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy percent button": "प्रगति प्रतिशत કૉપિ પ્રગતિ ટકા copy percent button pragati"'));
console.log('PASS Copy percent button has Hindi, Gujarati and romanized finder words');
