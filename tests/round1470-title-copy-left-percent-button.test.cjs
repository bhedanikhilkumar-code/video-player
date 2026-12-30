const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy percent left button": ["बचा प्रतिशत कॉपी करें बटन", "બાકી ટકા કૉપિ કરો બટન"]'));
console.log('PASS Copy percent left button has Hindi and Gujarati names');
