const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy percent left button": "बचा प्रतिशत કૉપિ બાકી ટકા copy percent left button"'));
console.log('PASS Copy percent left button has Hindi, Gujarati and romanized finder words');
