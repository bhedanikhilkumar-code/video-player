const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Choose files key": ["फ़ाइल चुनें कुंजी", "ફાઇલ પસંદ કરો કી"]'));
console.log('PASS Choose files key has Hindi and Gujarati names');
