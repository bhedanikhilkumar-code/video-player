const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Speed half button": ["गति आधी करें बटन", "ઝડપ અડધી કરો બટન"]'));
console.log('PASS Speed half button has Hindi and Gujarati names');
