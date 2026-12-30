const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Restart file button": "फ़ाइल फिर शुरू बटन ફાઇલ ફરી શરૂ બટન restart file button shuru start over"'));
console.log('PASS Restart file button has Hindi, Gujarati and romanized finder words');
