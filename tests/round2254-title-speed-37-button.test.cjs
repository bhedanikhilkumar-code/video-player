const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.7x button": ["गति 3.7x करें बटन", "ઝડપ 3.7x કરો બટન"]'));
console.log('PASS Speed 3.7x button has Hindi and Gujarati names');
