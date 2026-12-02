const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play start button": ["शुरू से चलाएँ बटन", "શરૂઆતથી ચલાવો બટન"]'));
console.log('PASS Play start button has Hindi and Gujarati names');
