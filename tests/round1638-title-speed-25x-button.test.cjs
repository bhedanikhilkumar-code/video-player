const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.5x button": ["गति 2.5x करें बटन", "ઝડપ 2.5x કરો બટન"]'));
console.log('PASS Speed 2.5x button has Hindi and Gujarati names');
