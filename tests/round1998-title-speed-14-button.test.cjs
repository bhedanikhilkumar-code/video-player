const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.4x button": ["गति 1.4x करें बटन", "ઝડપ 1.4x કરો બટન"]'));
console.log('PASS Speed 1.4x button has Hindi and Gujarati names');
