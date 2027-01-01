const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.8x button": ["गति 2.8x करें बटन", "ઝડપ 2.8x કરો બટન"]'));
console.log('PASS Speed 2.8x button has Hindi and Gujarati names');
