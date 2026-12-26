const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.85x button": ["गति 1.85x करें बटन", "ઝડપ 1.85x કરો બટન"]'));
console.log('PASS Speed 1.85x button has Hindi and Gujarati names');
