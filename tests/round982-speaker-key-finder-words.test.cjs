const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Speaker key": "[^"]*kunji[^"]*"/);
console.log('PASS Speaker key has romanized Hindi finder words');
