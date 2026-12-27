const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 1.25x button": ["गति 1.25x करें बटन", "ઝડપ 1.25x કરો બટન"]'));
console.log('PASS Speed 1.25x button has Hindi and Gujarati names');
