const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.75x button": ["गति 3.75x करें बटन", "ઝડપ 3.75x કરો બટન"]'));
console.log('PASS Speed 3.75x button has Hindi and Gujarati names');
