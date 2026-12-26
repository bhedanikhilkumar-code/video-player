// Round 9195: every store the reset clears has a name on the card that promises one.
//
// The storage check card shows "Other data (vp-...)" for a store it has no name for, and 70 of the 87
// stores the reset clears had none - the unfinished look a person notices on the one card that exists to
// explain what is being kept. They all have names now, in groups.
//
// The guard is the round: it reads the reset list out of index.html and the names map beside it, and fails
// naming the store that is missing a name, not just the count. A store added to the reset from here on has
// to be named in the same round, or this fails.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = require('./page-source.cjs')();

function resetList() {
  for (const m of src.matchAll(/(?:var|const|let)\s+KEYS\s*=\s*\[/g)) {
    const end = src.indexOf('];', m.index + m[0].length);
    const body = src.slice(m.index + m[0].length, end);
    const keys = new Set((body.match(/"(vp-[A-Za-z0-9._-]+)"/g) || []).map((s) => s.slice(1, -1)));
    if (keys.has('vp-prefs.v1') && keys.has('vp-favsort.v1')) return keys;
  }
  return new Set();
}

function named() {
  // Round 13577 (w9-notes): the anchor used to be the map's first entry, `var NAMES = { "vp-library.v1"`, and round 13529
  // put "vp-library.refused.v1" in front of it, so the guard failed on its own anchor while every store still had its
  // name. The page has three NAMES maps (two are noise and colour names); this takes the one that names the stores.
  let found = null;
  for (const m of src.matchAll(/var NAMES = \{/g)) {
    const block = src.slice(m.index, src.indexOf('};', m.index));
    if (block.indexOf('"vp-library.v1"') >= 0 && block.indexOf('"vp-prefs.v1"') >= 0) { found = block; break; }
  }
  assert.ok(found, 'the names map was found');
  return new Set([...found.matchAll(/"(vp-[A-Za-z0-9._-]+)"\s*:/g)].map((m) => m[1]));
}

const reset = resetList();
const names = named();
assert.ok(reset.size > 50, 'the reset list was found (' + reset.size + ' keys)');
assert.ok(names.size > 50, 'the names map was found (' + names.size + ' names)');

const missing = [...reset].filter((k) => !names.has(k)).sort();
assert.deepEqual(missing, [], 'every store the reset clears is named on the storage check card; missing: ' + missing.join(', '));

console.log('PASS every store the reset clears has a name (' + reset.size + ' checked)');
