const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.8x button": ["गति 3.8x करें बटन", "ઝડપ 3.8x કરો બટન"]'));
console.log('PASS Speed 3.8x button has Hindi and Gujarati names');
