const assert=require('node:assert/strict');const src=require('./page-source.cjs')();
assert.ok(src.includes('["Boost reset key", "boost reset key star asterisk shortcut volume boost back to 100 percent normal loud quiet gain local file", "#sc39"]'));assert.ok(src.includes('id="sc39"'));
console.log('PASS the feature finder points Boost reset key at the sc39 row');
