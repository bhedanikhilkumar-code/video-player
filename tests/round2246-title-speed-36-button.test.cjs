const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.6x button": ["गति 3.6x करें बटन", "ઝડપ 3.6x કરો બટન"]'));
console.log('PASS Speed 3.6x button has Hindi and Gujarati names');
