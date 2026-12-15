const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.2x button": ["गति 2.2x करें बटन", "ઝડપ 2.2x કરો બટન"]'));
console.log('PASS Speed 2.2x button has Hindi and Gujarati names');
