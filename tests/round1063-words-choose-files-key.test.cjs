const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Choose files key": "फ़ाइल चुनें कुंजी ફાઇલ પસંદ કરો કી choose files kunji key add more"'));
console.log('PASS Choose files key has Hindi, Gujarati and romanized finder words');
