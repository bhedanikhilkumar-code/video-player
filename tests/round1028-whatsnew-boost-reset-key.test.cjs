const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Boost reset key", "#sc39")'));
console.log('PASS What is new lists Boost reset key');
