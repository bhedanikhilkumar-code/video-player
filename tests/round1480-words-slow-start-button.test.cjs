const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Slow replay button": "धीमी गति से फिर चलाएँ ધીમી ઝડપે ફરી ચલાવો slow replay button"'));
console.log('PASS Slow replay button has Hindi, Gujarati and romanized finder words');
