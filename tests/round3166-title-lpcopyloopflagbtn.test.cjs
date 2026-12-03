const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy repeat flag button": ["रिपीट फ्लैग कॉपी करें बटन", "રિપીટ ફ્લેગ કૉપિ કરો બટન"]'));
console.log('PASS Copy repeat flag button has Hindi and Gujarati names');
