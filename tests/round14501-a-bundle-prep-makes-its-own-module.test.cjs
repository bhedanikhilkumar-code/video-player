#!/usr/bin/env node
// Round 14501 (lane queue): a bundle round's prep makes its own module and never renames the bundle.
//
// Paid for on 2026-12-26: a module written before the landing declared a base the tip had left, and a prep that renamed
// the bundle to keep its name stable was refused by the gate, because a bundle name changes only through the relink
// tool. Both rules are in docs/guard-discipline.md section 83; this guard holds them.
//
// Red on the base: section 83 does not exist.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const doc = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');

assert.match(doc, /## 83\. A bundle round's prep makes its own module, and it never renames the bundle/,
  'guard-discipline.md carries section 83');
assert.match(doc, /scripts\/mkpatch\.py/, 'and names the tool a prep uses to make its module');
assert.match(doc, /scripts\/vp-relink\.cjs/, 'and the relink tool that owns a bundle name');

// no prep in the repo renames a bundle itself: the name belongs to the relink tool.
const scripts = fs.readdirSync(path.join(root, 'scripts')).filter((f) => /prep.*\.(py|sh|cjs)$/.test(f));
const offenders = [];
for (const f of scripts) {
  const src = fs.readFileSync(path.join(root, 'scripts', f), 'utf8');
  const renames = src.match(/mv\s+["']?app-1\.[0-9a-f]+\.js|os\.rename\([^)]*app-1\.|fs\.renameSync\([^)]*app-1\./g) || [];
  if (renames.length) offenders.push(f + ': ' + renames.join(', '));
}
assert.deepEqual(offenders, [], 'no prep renames a bundle by hand: ' + JSON.stringify(offenders));

console.log('OK - the two prep rules are written down and no prep in the repo renames a bundle by hand');
