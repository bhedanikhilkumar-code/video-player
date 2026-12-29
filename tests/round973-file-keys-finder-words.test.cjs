const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"File player keys": "[^"]*kunji[^"]*"/);
console.log('PASS File player keys has romanized Hindi finder words');
