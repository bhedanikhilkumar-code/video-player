const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Save list key": ["सूची सेव करने की कुंजी", "યાદી સેવ કરવાની કી"]'));
console.log('PASS Save list key has Hindi and Gujarati names');
