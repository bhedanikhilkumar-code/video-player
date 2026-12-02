const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Fast replay button", "fast replay from start button 1.5x faster restart local file", "#lpFastStartBtn"]'));assert.ok(src.includes('id="lpFastStartBtn"'));
console.log('PASS the feature finder points Fast replay button at the lpFastStartBtn row');
