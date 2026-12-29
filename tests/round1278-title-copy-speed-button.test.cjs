const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Copy speed button": ["चलाने की गति कॉपी करें बटन", "ચલાવવાની ઝડપ કૉપિ કરો બટન"]'));
console.log('PASS Copy speed button has Hindi and Gujarati names');
