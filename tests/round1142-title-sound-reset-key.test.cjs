const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Sound reset key": ["साउंड रीसेट कुंजी", "સાઉન્ડ રીસેટ કી"]'));
console.log('PASS Sound reset key has Hindi and Gujarati names');
