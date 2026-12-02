const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Volume three quarters button", "#lpVol75Btn")'));
console.log('PASS What is new lists Volume three quarters button');
