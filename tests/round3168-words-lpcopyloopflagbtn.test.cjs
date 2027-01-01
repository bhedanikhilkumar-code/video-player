const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy repeat flag button": "रिपीट फ्लैग कॉपी करें રિપીટ ફ્લેગ કૉપિ કરો copy repeat flag button whole video repeat on off"'));
console.log('PASS Copy repeat flag button has Hindi, Gujarati and romanized finder words');
