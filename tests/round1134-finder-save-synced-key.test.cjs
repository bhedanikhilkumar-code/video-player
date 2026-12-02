const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('["Save synced key", "save synced key f9 shortcut save download subtitles new timing corrected srt vtt local file", "#sc51"]'));assert.ok(src.includes('id="sc51"'));
console.log('PASS the feature finder points Save synced key at the sc51 row');
