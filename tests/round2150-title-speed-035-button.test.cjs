const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.35x button": ["गति 0.35x करें बटन", "ઝડપ 0.35x કરો બટન"]'));
console.log('PASS Speed 0.35x button has Hindi and Gujarati names');
