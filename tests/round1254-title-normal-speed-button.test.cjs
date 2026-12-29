const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Normal speed button": ["सामान्य गति बटन", "સામાન્ય ઝડપ બટન"]'));
console.log('PASS Normal speed button has Hindi and Gujarati names');
