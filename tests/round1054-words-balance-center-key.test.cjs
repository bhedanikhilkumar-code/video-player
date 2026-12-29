const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Balance center key": "बैलेंस सेंटर कुंजी બેલેન્સ સેન્ટર કી balance center kunji key stereo"'));
console.log('PASS Balance center key has Hindi, Gujarati and romanized finder words');
