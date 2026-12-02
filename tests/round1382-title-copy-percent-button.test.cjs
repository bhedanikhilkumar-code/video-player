const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy percent button": ["प्रगति प्रतिशत कॉपी करें बटन", "પ્રગતિ ટકા કૉપિ કરો બટન"]'));
console.log('PASS Copy percent button has Hindi and Gujarati names');
