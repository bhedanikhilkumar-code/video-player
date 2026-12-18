// Every vp* identifier the bundle calls must have a definition in the bundle.
//
// Round 12414 renamed fourteen call sites to vpAddedSince12414 while the helper kept its own name, so all fourteen
// replace-the-queue undos threw a ReferenceError before they could offer Undo: the queue was replaced, the save
// succeeded, and the Undo line was never reached. A count pin proved the call text existed and proved nothing about it
// running. This is the check that would have caught it, and it is generic on purpose - it knows nothing about any round.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
// every app bundle, because a helper defined in one is called from another
const bundles = fs.readdirSync(root).filter((f) => /^app-\d+\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.ok(bundles.length >= 1, 'the page loads at least one app bundle: ' + JSON.stringify(bundles));
const src = bundles.map((f) => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
// index.html carries its own inline script, and a helper defined there is callable from the bundles
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const everything = src + '\n' + page;

// every vp* name that is called
const called = new Set();
for (const m of everything.matchAll(/\b(vp[A-Za-z0-9_$]*)\s*\(/g)) called.add(m[1]);
// every vp* name that is defined, however it is written
const defined = new Set();
for (const m of everything.matchAll(/\bfunction\s+(vp[A-Za-z0-9_$]*)\s*\(/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\bvar\s+(vp[A-Za-z0-9_$]*)\s*=/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\b(?:window\.)?(vp[A-Za-z0-9_$]*)\s*=\s*function\b/g)) defined.add(m[1]);
for (const m of everything.matchAll(/\bwindow\.(vp[A-Za-z0-9_$]*)\s*=/g)) defined.add(m[1]);
// a name that is only ever called inside `typeof x === "function"` guards is still called; nothing here excuses it
const missing = [...called].filter((n) => !defined.has(n)).sort();
assert.deepEqual(missing, [],
  'these vp* names are called but never defined in the bundle, so every call to them throws a ReferenceError: ' +
  JSON.stringify(missing));
console.log('vp* names called: ' + called.size + ', all defined');
