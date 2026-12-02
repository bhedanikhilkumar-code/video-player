const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Balance center key": ["बैलेंस सेंटर कुंजी", "બેલેન્સ સેન્ટર કી"]'));
console.log('PASS Balance center key has Hindi and Gujarati names');
