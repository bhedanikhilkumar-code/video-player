const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Back 75 seconds button", "#lpBack75Btn")'));
console.log('PASS What is new lists Back 75 seconds button');
