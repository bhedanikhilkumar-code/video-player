const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed 3.95x button": ["गति 3.95x करें बटन", "ઝડપ 3.95x કરો બટન"]'));
console.log('PASS Speed 3.95x button has Hindi and Gujarati names');
