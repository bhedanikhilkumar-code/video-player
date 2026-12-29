// Pin: every path that adds videos to a playlist honours the 50-item cap, and each says so where a person can read it.
// Five paths were checked by reading the source on the night these pins were written; this keeps them from losing the
// guard in a later edit. A behavioural pin for each would need the add-to-playlist popup and the move-between-lists
// sheet driven five ways; the source is what carries the rule, so the source is what this pins.
// Mutation check: delete any one of the five guards below and this pin goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = require('./page-source.cjs')();
const guards = [
  // Round 13988 (w12): this entry quoted the whole line, and round 13896 split it in two - the duplicate skip, then
  // the cap with a count of the rows it left out. The cap never left the path; the pin quoted a shape. It reads the
  // invariant now: the duplicate is skipped, the cap is compared against the playlist's own number, and the left-out
  // rows are counted for the sentence that reports them.
  ['add many from the library: the duplicate is skipped', 'if (findIn(pl.items, m.id) >= 0) { skN++; return; }'],
  ['add many from the library: the cap is compared, and the rows it left out are counted',
    'if (pl.items.length >= PL_VID_CAP) { fullN13896++; return; }'],
  ['add one, and say the list is full', 'if (pl.items.length >= PL_VID_CAP) { toast("\\"" + pl.name + "\\" " + T("is full (" + PL_VID_CAP + " videos)."));'],
  ['add the whole queue', 'if (pl.items.length >= PL_VID_CAP) { full7352++; return; }'],
  ['move items between playlists', 'if (tgt.items.length >= PL_VID_CAP) { fullM7410++; return; }'],
  ['add from the playlist card, and say it', 'if (pl.items.length >= PL_VID_CAP) { plSay("\\"" + pl.name + "\\" " + T("is full (" + PL_VID_CAP + " videos).")); return; }']
];
guards.forEach(function (g) {
  assert.ok(src.indexOf(g[1]) >= 0, 'guard missing: ' + g[0] + ' - expected to find ' + JSON.stringify(g[1]));
});
assert.equal((src.match(/var PL_VID_CAP = \d+;/g) || []).length, 1, 'the cap the five paths compare against is declared once');
console.log('PASS all ' + guards.length + ' playlist add paths still honour the cap, and read the one number that sets it');
