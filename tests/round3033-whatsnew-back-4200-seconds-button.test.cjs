const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Back 4200 seconds button", "#lpBack4200Btn")'));
console.log('PASS What is new lists Back 4200 seconds button');
