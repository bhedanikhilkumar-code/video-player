#!/usr/bin/env node
// Every vp* identifier the app calls must have a definition in the app.
//
// Round 12414 renamed fourteen call sites to a helper name that was never defined, so all fourteen replace-the-queue undos
// threw a ReferenceError before they could offer Undo: the queue was replaced, the save succeeded, and the line that offers
// Undo was never reached. Nothing about the queue's contents looked wrong. This check would have caught it on the commit
// that made it, and it is generic on purpose - it knows nothing about any round.
//
//   node scripts/check-vp-identifiers.cjs [root]
//
// Prints OK or NO the way check-bundles does, and exits non-zero on NO.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const bundles = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort();
if (!bundles.length) {
  console.log('NO: no app-<n>.<hash>.js bundles in ' + root);
  process.exit(1);
}
// every bundle, because a helper defined in one is called from another, and the page's own inline script
// Round 13001 (w2): the page as a browser assembles it, through the reader the app's own tests use - every bundle the page
// loads, inlined where the page loads it, plus the page's own inline script.
const everything = require(path.join(__dirname, '..', 'tests', 'page-source.cjs'))(root);

const called = new Set();
for (const m of everything.matchAll(/\b(vp[A-Za-z0-9_$]*)\s*\(/g)) called.add(m[1]);
const defined = new Set();
for (const m of everything.matchAll(/\bfunction\s+(vp[A-Za-z0-9_$]*)\s*\(/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\bvar\s+(vp[A-Za-z0-9_$]*)\s*=/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\b(?:window\.)?(vp[A-Za-z0-9_$]*)\s*=\s*function\b/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\bwindow\.(vp[A-Za-z0-9_$]*)\s*=/g)) defined.add(m[1]);

const missing = [...called].filter((n) => !defined.has(n)).sort();
if (missing.length) {
  console.log('NO: ' + missing.length + ' vp* name(s) are called but never defined, so every call to them throws a ' +
    'ReferenceError: ' + missing.join(', '));
  process.exit(1);
}
console.log('OK: ' + called.size + ' vp* names called, all defined');
