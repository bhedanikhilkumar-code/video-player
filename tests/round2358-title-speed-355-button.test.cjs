const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.55x button": ["गति 3.55x करें बटन", "ઝડપ 3.55x કરો બટન"]'));
console.log('PASS Speed 3.55x button has Hindi and Gujarati names');
