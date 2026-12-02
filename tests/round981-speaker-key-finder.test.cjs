const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/\["Speaker key", "[^"]*bluetooth[^"]*", "#sc34"\]/);assert.ok(src.includes('id="sc34"'));
console.log('PASS the feature finder points Speaker key at the sc34 row');
