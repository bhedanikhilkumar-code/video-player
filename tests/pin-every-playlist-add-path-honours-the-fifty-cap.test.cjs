// Pin: every path that adds videos to a playlist honours the 50-item cap, and each says so where a person can read it.
// Five paths were checked by reading the source on the night these pins were written; this keeps them from losing the
// guard in a later edit. A behavioural pin for each would need the add-to-playlist popup and the move-between-lists
// sheet driven five ways; the source is what carries the rule, so the source is what this pins.
// Mutation check: delete any one of the five guards below and this pin goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const src = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const guards = [
  ['add many from the library', 'if (findIn(pl.items, m.id) >= 0 || pl.items.length >= 50) { skN++; return; }'],
  ['add one, and say the list is full', 'if (pl.items.length >= 50) { toast("\\"" + pl.name + "\\" " + T("is full (50 videos)."));'],
  ['add the whole queue', 'if (pl.items.length >= 50) { full7352++; return; }'],
  ['move items between playlists', 'if (tgt.items.length >= 50) { fullM7410++; return; }'],
  ['add from the playlist card, and say it', 'if (pl.items.length >= 50) { plSay("\\"" + pl.name + "\\" " + T("is full (50 videos).")); return; }']
];
guards.forEach(function (g) {
  assert.ok(src.indexOf(g[1]) >= 0, 'guard missing: ' + g[0] + ' - expected to find ' + JSON.stringify(g[1]));
});
console.log('PASS all ' + guards.length + ' playlist add paths still honour the 50-item cap');
