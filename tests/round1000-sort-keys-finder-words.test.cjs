const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.match(src,/"Sort keys": "[^"]*kunji[^"]*"/);
console.log('PASS Sort keys has romanized Hindi finder words');
