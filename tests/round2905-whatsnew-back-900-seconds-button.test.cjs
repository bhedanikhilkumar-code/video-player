const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Back 900 seconds button", "#lpBack900Btn")'));
console.log('PASS What is new lists Back 900 seconds button');
