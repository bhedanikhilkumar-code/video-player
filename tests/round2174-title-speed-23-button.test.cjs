const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.3x button": ["गति 2.3x करें बटन", "ઝડપ 2.3x કરો બટન"]'));
console.log('PASS Speed 2.3x button has Hindi and Gujarati names');
