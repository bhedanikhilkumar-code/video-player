const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Reset sound button": "साउंड रीसेट बटन સાઉન્ડ રીસેટ બટન reset sound button awaaz normal"'));
console.log('PASS Reset sound button has Hindi, Gujarati and romanized finder words');
