const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Copy frame number button", "#lpCopyFrameBtn")'));
console.log('PASS What is new lists Copy frame number button');
