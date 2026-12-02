const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('__vpWnew283("Balance nudge keys", "#sc48")'));
console.log('PASS What is new lists Balance nudge keys');
