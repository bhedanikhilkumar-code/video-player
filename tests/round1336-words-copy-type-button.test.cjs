const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Copy file type button": "फ़ाइल का प्रकार કૉપિ ફાઇલનો પ્રકાર copy file type button format prakar"'));
console.log('PASS Copy file type button has Hindi, Gujarati and romanized finder words');
