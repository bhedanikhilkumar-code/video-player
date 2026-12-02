const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Restart file button": "फ़ाइल फिर शुरू बटन ફાઇલ ફરી શરૂ બટન restart file button shuru start over"'));
console.log('PASS Restart file button has Hindi, Gujarati and romanized finder words');
