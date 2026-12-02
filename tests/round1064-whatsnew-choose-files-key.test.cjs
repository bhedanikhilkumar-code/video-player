const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Choose files key", "#sc43")'));
console.log('PASS What is new lists Choose files key');
