const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Add chapter key": "अध्याय जोड़ें कुंजी પ્રકરણ ઉમેરો કી add chapter kunji key adhyay"'));
console.log('PASS Add chapter key has Hindi, Gujarati and romanized finder words');
