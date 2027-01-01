const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('"Cast key": ["कास्ट कुंजी", "કાસ્ટ કી"]'));
console.log('PASS Cast key has Hindi and Gujarati names');
