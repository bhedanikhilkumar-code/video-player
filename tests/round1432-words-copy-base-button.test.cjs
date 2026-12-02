const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy base name button": "एक्सटेंशन के बिना नाम કૉપિ એક્સ્ટેંશન વિના નામ copy base name button"'));
console.log('PASS Copy base name button has Hindi, Gujarati and romanized finder words');
