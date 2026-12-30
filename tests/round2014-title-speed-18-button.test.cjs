const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.8x button": ["गति 1.8x करें बटन", "ઝડપ 1.8x કરો બટન"]'));
console.log('PASS Speed 1.8x button has Hindi and Gujarati names');
