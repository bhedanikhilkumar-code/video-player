const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Sound reset key", "sound reset key f10 shortcut volume boost balance equalizer normal default back local file", "#sc52"]'));assert.ok(src.includes('id="sc52"'));
console.log('PASS the feature finder points Sound reset key at the sc52 row');
