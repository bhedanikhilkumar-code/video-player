const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.25x button": ["गति 3.25x करें बटन", "ઝડપ 3.25x કરો બટન"]'));
console.log('PASS Speed 3.25x button has Hindi and Gujarati names');
