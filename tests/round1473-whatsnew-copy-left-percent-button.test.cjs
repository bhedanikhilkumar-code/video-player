const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('__vpWnew283("Copy percent left button", "#lpCopyLeftPctBtn")'));
console.log('PASS What is new lists Copy percent left button');
