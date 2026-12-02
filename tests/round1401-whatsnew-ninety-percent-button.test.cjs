const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Ninety percent button", "#lpNinetyPctBtn")'));
console.log('PASS What is new lists Ninety percent button');
