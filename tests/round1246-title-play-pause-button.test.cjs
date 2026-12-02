const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Play pause button": ["चलाएँ या रोकें बटन", "ચલાવો અથવા રોકો બટન"]'));
console.log('PASS Play pause button has Hindi and Gujarati names');
