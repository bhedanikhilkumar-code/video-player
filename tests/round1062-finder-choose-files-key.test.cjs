const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Choose files key", "choose files key colon shortcut add more pick open videos audio local file", "#sc43"]'));assert.ok(src.includes('id="sc43"'));
console.log('PASS the feature finder points Choose files key at the sc43 row');
