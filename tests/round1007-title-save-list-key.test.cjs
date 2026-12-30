const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Save list key": ["सूची सहेजने की कुंजी", "યાદી સાચવવાની કી"]'));
console.log('PASS Save list key has Hindi and Gujarati names');
