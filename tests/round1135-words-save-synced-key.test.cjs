const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.ok(src.includes('"Save synced key": "सिंक सबटाइटल सेव कुंजी સિંક સબટાઇટલ સેવ કી save synced kunji key subtitles download"'));
console.log('PASS Save synced key has Hindi, Gujarati and romanized finder words');
