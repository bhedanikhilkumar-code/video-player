const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Subtitle file key": "सबटाइटल फ़ाइल कुंजी સબટાઇટલ ફાઇલ કી subtitle kunji key srt vtt"'));
console.log('PASS Subtitle file key has Hindi, Gujarati and romanized finder words');
