const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Sound preset key", "sound preset key question mark shortcut equalizer eq bass vocal treble flat cycle local file", "#sc45"]'));assert.ok(src.includes('id="sc45"'));
console.log('PASS the feature finder points Sound preset key at the sc45 row');
