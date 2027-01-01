const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.7x button": ["गति 2.7x करें बटन", "ઝડપ 2.7x કરો બટન"]'));
console.log('PASS Speed 2.7x button has Hindi and Gujarati names');
