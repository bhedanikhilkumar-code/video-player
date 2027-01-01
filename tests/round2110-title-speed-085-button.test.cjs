const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.85x button": ["गति 0.85x करें बटन", "ઝડપ 0.85x કરો બટન"]'));
console.log('PASS Speed 0.85x button has Hindi and Gujarati names');
