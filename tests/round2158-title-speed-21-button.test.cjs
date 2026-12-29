const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 2.1x button": ["गति 2.1x करें बटन", "ઝડપ 2.1x કરો બટન"]'));
console.log('PASS Speed 2.1x button has Hindi and Gujarati names');
