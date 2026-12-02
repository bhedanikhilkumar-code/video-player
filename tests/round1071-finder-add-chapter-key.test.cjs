const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Add chapter key", "add chapter key double quote shortcut chapters mark bookmark time local file", "#sc44"]'));assert.ok(src.includes('id="sc44"'));
console.log('PASS the feature finder points Add chapter key at the sc44 row');
