const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Volume boost keys": "[^"]*kunji[^"]*"/);
console.log('PASS Volume boost keys has romanized Hindi finder words');
