const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Fast replay button": "तेज़ गति से फिर चलाएँ ઝડપી ગતિએ ફરી ચલાવો fast replay button"'));
console.log('PASS Fast replay button has Hindi, Gujarati and romanized finder words');
