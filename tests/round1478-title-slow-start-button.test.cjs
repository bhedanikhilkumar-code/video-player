const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Slow replay button": ["धीमी गति से फिर चलाएँ बटन", "ધીમી ઝડપે ફરી ચલાવો બટન"]'));
console.log('PASS Slow replay button has Hindi and Gujarati names');
