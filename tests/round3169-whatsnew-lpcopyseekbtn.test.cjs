const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Copy seeking state button", "#lpCopySeekBtn")'));
console.log('PASS What is new lists Copy seeking state button');
