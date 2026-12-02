const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Add chapter key", "#sc44")'));
console.log('PASS What is new lists Add chapter key');
