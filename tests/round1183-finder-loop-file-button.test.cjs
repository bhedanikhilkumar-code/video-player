const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Loop file button", "loop file button repeat this file again and again replay local file", "#lpLoopFileBtn"]'));assert.ok(src.includes('id="lpLoopFileBtn"'));
console.log('PASS the feature finder points Loop file button at the lpLoopFileBtn row');
