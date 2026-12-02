const assert=require('node:assert/strict');const src=require('fs').readFileSync(require('path').join(__dirname,'..','index.html'),'utf8');
assert.match(src,/"Speaker key":\s*\["स्पीकर कुंजी",\s*"સ્પીકર કી"\]/);
console.log('PASS Speaker key has Hindi and Gujarati names');
