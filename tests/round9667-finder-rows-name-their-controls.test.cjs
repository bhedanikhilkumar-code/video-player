// Round 9667 (w2): five finder tests were red on main, and all five were the same stale shape - a one-line
// check that index.html still contains a feature row written out in full, keywords and all:
//
//   assert.ok(src.includes('["Copy time button", "copy time button current time clipboard timestamp ...", "#lpCopyTimeBtn"]'));
//
// The rows still exist. Their keywords were rewritten (round 9410 gave every row the phrases a person actually
// types), so the checks failed while the finder was working. Verdict for all five: stale subject, live rule -
// the rule being that these controls can be found by the finder and the row points at the real control.
//
// This replaces the five with the rule instead of the wording: the row is found by its name and its selector,
// the selector has to be an id the page really has, and the row count is asserted so a parse that matches
// nothing cannot pass.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = src.indexOf('var FEATS = [');
assert.ok(start > 0, 'the feature finder table was found');
const block = src.slice(start, src.indexOf('\n    ];', start));
const ROW = /^\s*\["((?:[^"\\]|\\.)+)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"([^"]+)"\]/gm;
const rows = [...block.matchAll(ROW)].map((m) => ({ name: m[1], kw: m[2], sel: m[3] }));
assert.ok(rows.length > 1500, 'the feature rows were read (' + rows.length + ')');

const WANTED = [
  ['Copy time button', '#lpCopyTimeBtn'],
  ['Mute button', '#lpMuteBtn'],
  ['Loop file button', '#lpLoopFileBtn'],
  ['Copy time left button', '#lpCopyLeftBtn'],
  ['Copy time left in seconds button', '#lpCopyLeftSecBtn']
];
for (const [name, sel] of WANTED) {
  const hit = rows.filter((r) => r.sel === sel);
  assert.ok(hit.length >= 1, 'the finder has a row pointing at ' + sel);
  assert.ok(hit.some((r) => r.name === name), 'and one of them is named ' + JSON.stringify(name) + ' (found ' + hit.map((r) => JSON.stringify(r.name)).join(', ') + ')');
  assert.ok(hit.every((r) => r.kw.trim().length > 0), 'and every row for it carries searchable words');
  // The row points at a control the page really has. A row whose target does not exist is a dead pick.
  assert.ok(src.includes('id="' + sel.slice(1) + '"'), 'the control the row points at exists (' + sel + ')');
}
console.log('PASS the finder still has a named row for each of the five controls, and each row points at a real control');
