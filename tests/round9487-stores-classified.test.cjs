// Round 9487 (w2), rewritten in round 13525 (w9-notes) to read a document instead of its own two lists.
//
// The backup has grown one store at a time - rounds 282, 296, 6083, 7383, 8248 and 8854 each closed a store that
// rode no backup, and each was found by a person losing their setup on a new phone. This test asks the question of
// every store at once: read the keys the page writes, read where the backup carries them, and fail on a key that is
// in neither place.
//
// Why the lists moved out: this file used to hold them itself - DEVICE_ONLY and CARRIED_AS, two hand-kept maps with
// no round on any line. The page writes 94 stores and the maps covered them only as long as somebody remembered to
// edit both, which is how the guard went red on a store round 13090 had carried for weeks. The inventory is now
// docs/store-classification.md: one line per store, where it rides, and the round that decided it. This file reads
// that document and checks it against the page, so the answer has one home and the guard cannot drift from it.
//
// What is checked:
//   1. every store the page writes has a line, and every line names a store the page still writes (both directions);
//   2. a line that says the backup's settings list, a settings[...] line or the raw-key table is checked against the
//      page, so a store that loses its ride fails here rather than on somebody's new phone;
//   3. a device-only line carries a reason, not just the words "device only".
// A store the page writes with no line is the failure this file exists for: it fails by name.
//
// Round 9601: only the file name moved. This script loads no browser and no harness, so it belongs in the Node job,
// which runs *.test.cjs; named plain .cjs it ran in no job at all.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const file = process.argv[2] || null;
const src = file ? fs.readFileSync(file, 'utf8') : require('./page-source.cjs')();

// Keys the page writes, resolving `var KEY = "vp-..."` names.
const vars = {};
src.replace(/(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*["']([\w.\-]{3,60})["']/g, (m, n, v) => { if (!vars[n]) vars[n] = v; });
const written = new Set();
src.replace(/localStorage\.setItem\(\s*["']([\w.\-]+)["']/g, (m, k) => { written.add(k); });
src.replace(/vpSafeSet475\(\s*["']([\w.\-]+)["']/g, (m, k) => { written.add(k); });
src.replace(/localStorage\.setItem\(\s*([A-Za-z_$][\w$]*)\s*,/g, (m, n) => { if (vars[n]) written.add(vars[n]); });
const vpWritten = [...written].filter((k) => k.indexOf('vp-') === 0).sort();
assert.ok(vpWritten.length > 40, 'the page writes a real set of stores (' + vpWritten.length + ')');

// Where the backup carries a store, derived from the page: the settings list, an explicit settings[...] line, the
// raw-key table.
const settingsList = new Set(['vp-prefs.v1']);
const listStart = src.indexOf('["vp-lp.v1", "vp-lp-pos.v1"');
assert.ok(listStart > 0, 'the backup\'s settings list is still in the page');
src.slice(listStart, src.indexOf(']', listStart)).replace(/"(vp-[^"]+)"/g, (m, k) => settingsList.add(k));
const rawKeys = new Set();
const rawStart = src.indexOf('var VP_RAW_KEYS = {');
assert.ok(rawStart > 0, 'the raw-key table is still in the page');
src.slice(rawStart, src.indexOf('};', rawStart)).replace(/"(vp-[^"]+)"/g, (m, k) => rawKeys.add(k));
src.replace(/VP_RAW_KEYS\[\s*"([^"]+)"\s*\]/g, (m, k) => rawKeys.add(k));
const explicitSettings = new Set();
src.replace(/data\.settings\[\s*"([^"]+)"\s*\]/g, (m, k) => explicitSettings.add(k));

// The document: | `key` | where it rides | why, and the round that decided it |
const docPath = path.join(root, 'docs/store-classification.md');
const doc = fs.readFileSync(docPath, 'utf8');
const rows = new Map();
doc.split('\n').forEach((line) => {
  const m = /^\|\s*`(vp-[^`]+)`\s*\|\s*([^|]+?)\s*\|\s*(.*?)\s*\|\s*$/.exec(line);
  if (m) rows.set(m[1], { where: m[2], why: m[3] });
});
assert.ok(rows.size > 40, 'the document lists a real set of stores (' + rows.size + ')');

// 1. both directions: no store without a line, no line without a store.
// Round 14536 (w3-storage): docs/store-classification.md names the recovered copies with one row, `vp-corrupt-`, because a copy is
// made per store that breaks. Both checks below compared whole keys, so every copy read as a store with no line and
// the row itself read as a line for a store the page no longer writes.
const rowFor = (k) => rows.has(k) ? k
  : (k.indexOf('vp-corrupt-') === 0 && rows.has('vp-corrupt-') ? 'vp-corrupt-' : null);
const missing = vpWritten.filter((k) => !rowFor(k));
assert.deepEqual(missing, [], 'the page writes stores with no line in docs/store-classification.md: ' + missing.join(', ')
  + ' - add a line for each, saying where it rides and why');
const stale = [...rows.keys()].filter((k) => vpWritten.indexOf(k) < 0 && !(k.slice(-1) === '-' && vpWritten.some((w) => w.indexOf(k) === 0)));
assert.deepEqual(stale, [], 'docs/store-classification.md lists stores the page no longer writes: ' + stale.join(', ')
  + ' - drop those lines, or the document stops being the list of what is there');

// 2. a line that names a ride is checked against the page.
const wrong = [];
for (const [k, row] of rows) {
  if (row.where === 'device only') continue;
  if (/^settings\["/.test(row.where)) {
    if (!explicitSettings.has(k)) wrong.push(k + ' says ' + row.where + ' and the page has no such line');
  } else if (/settings list/.test(row.where)) {
    if (!settingsList.has(k)) wrong.push(k + ' says the settings list and that list does not carry it');
  } else if (/raw-key table/.test(row.where)) {
    if (!rawKeys.has(k)) wrong.push(k + ' says the raw-key table and that table does not carry it');
  } else if (!/^the file's /.test(row.where) && !/^settings\./.test(row.where) && !/sessionStorage/.test(row.where)) {
    wrong.push(k + ' says "' + row.where + '", which is not one of the four rides');
  }
}
assert.deepEqual(wrong, [], 'lines whose ride the page does not agree with: ' + wrong.join('; '));

// 3. a device-only line carries a reason.
const thin = [...rows].filter(([, row]) => row.where === 'device only' && row.why.replace(/[^a-z]/gi, '').length < 20)
  .map(([k]) => k);
assert.deepEqual(thin, [], 'device-only lines with no reason: ' + thin.join(', ') + ' - say why the store must not travel');

const deviceOnly = [...rows.values()].filter((r) => r.where === 'device only').length;
console.log('PASS ' + vpWritten.length + ' stores written, ' + rows.size + ' lines in docs/store-classification.md, '
  + (rows.size - deviceOnly) + ' carried by the backup and ' + deviceOnly + ' device-only with a reason');
