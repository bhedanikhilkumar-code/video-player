const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Equalizer flat key": ["इक्वलाइज़र फ्लैट कुंजी", "ઇક્વેલાઇઝર ફ્લેટ કી"]'));
console.log('PASS Equalizer flat key has Hindi and Gujarati names');
