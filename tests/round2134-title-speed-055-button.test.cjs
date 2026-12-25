const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.55x button": ["गति 0.55x करें बटन", "ઝડપ 0.55x કરો બટન"]'));
console.log('PASS Speed 0.55x button has Hindi and Gujarati names');
