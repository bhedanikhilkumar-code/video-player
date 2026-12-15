const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.75x button": ["गति 0.75x करें बटन", "ઝડપ 0.75x કરો બટન"]'));
console.log('PASS Speed 0.75x button has Hindi and Gujarati names');
