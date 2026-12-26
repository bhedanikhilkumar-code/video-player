const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.85x button": ["गति 3.85x करें बटन", "ઝડપ 3.85x કરો બટન"]'));
console.log('PASS Speed 3.85x button has Hindi and Gujarati names');
