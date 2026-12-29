const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Step size keys": "स्टेप आकार कुंजी સ્ટેપ કદ કી step size kunji key frame fps bracket"'));
console.log('PASS Step size keys has Hindi, Gujarati and romanized finder words');
