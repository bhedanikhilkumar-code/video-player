const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.05x button": ["गति 1.05x करें बटन", "ઝડપ 1.05x કરો બટન"]'));
console.log('PASS Speed 1.05x button has Hindi and Gujarati names');
