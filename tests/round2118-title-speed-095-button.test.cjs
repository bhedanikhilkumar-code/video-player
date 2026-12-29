const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 0.95x button": ["गति 0.95x करें बटन", "ઝડપ 0.95x કરો બટન"]'));
console.log('PASS Speed 0.95x button has Hindi and Gujarati names');
