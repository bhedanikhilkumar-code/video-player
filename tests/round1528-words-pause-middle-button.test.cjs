const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Pause at middle button": "बीच में रोकें વચ્ચે રોકો pause middle button"'));
console.log('PASS Pause at middle button has Hindi, Gujarati and romanized finder words');
