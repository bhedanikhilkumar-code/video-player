const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Balance center key", "#sc42")'));
console.log('PASS What is new lists Balance center key');
