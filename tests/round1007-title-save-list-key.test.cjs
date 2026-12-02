const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Save list key": ["सूची सहेजने की कुंजी", "યાદી સાચવવાની કી"]'));
console.log('PASS Save list key has Hindi and Gujarati names');
