const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Equalizer flat key": ["इक्वलाइज़र फ्लैट कुंजी", "ઇક્વેલાઇઝર ફ્લેટ કી"]'));
console.log('PASS Equalizer flat key has Hindi and Gujarati names');
