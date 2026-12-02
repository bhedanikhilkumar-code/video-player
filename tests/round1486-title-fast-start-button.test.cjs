const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Fast replay button": ["तेज़ गति से फिर चलाएँ बटन", "ઝડપી ગતિએ ફરી ચલાવો બટન"]'));
console.log('PASS Fast replay button has Hindi and Gujarati names');
