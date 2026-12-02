const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy base name button": ["एक्सटेंशन के बिना नाम कॉपी करें बटन", "એક્સ્ટેંશન વિના નામ કૉપિ કરો બટન"]'));
console.log('PASS Copy base name button has Hindi and Gujarati names');
