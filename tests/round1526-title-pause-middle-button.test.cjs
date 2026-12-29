const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Pause at middle button": ["बीच में रोकें बटन", "વચ્ચે રોકો બટન"]'));
console.log('PASS Pause at middle button has Hindi and Gujarati names');
