const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed three quarters button": ["गति तीन चौथाई करें बटन", "ઝડપ ત્રણ ચતુર્થાંશ કરો બટન"]'));
console.log('PASS Speed three quarters button has Hindi and Gujarati names');
