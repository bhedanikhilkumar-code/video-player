// Round 12475 (playlists lane): the lock's own sentence does not name a shorter list than the lock blocks.
//
// Locking a playlist makes fifteen of its chips refuse - Sort A-Z, Split, Merge into, Update, Remove duplicates, Reverse
// order, Shuffle order, Keep first, By length, By rating, Sort by most played, Remove watched, Add the queue to this
// playlist, Rename and Delete. The chip that locks it answered "Rename, Delete and removing videos need Unlock first.",
// which names two of the fifteen and reads as the rule: a person who has read it expects sorting, splitting and the rest
// to work, and meets "This playlist is locked." instead.
//
// The rule this guard keeps: a sentence that names the blocked chips names all of them, or names none and points at the
// way out. A partial list is worse than no list.
//
// Mutation check: put the three-item sentence back and this guard names the chips it leaves out.
const assert = require('node:assert/strict');
const html = require('./page-source.cjs')();

const sites = [...html.matchAll(/T\("This playlist is locked\."\)/g)].map((m) => m.index);
assert.ok(sites.length >= 15, 'the lock refuses at ' + sites.length + ' sites');
const blocked = [];
for (const at of sites) {
  const labels = [...html.slice(Math.max(0, at - 4000), at).matchAll(/btn\(T\("((?:[^"\\]|\\.)*)"\)/g)].map((m) => m[1]);
  if (labels.length) blocked.push(labels[labels.length - 1]);
}
const named = [...new Set(blocked)];
assert.ok(named.length >= 14, 'the chips that refuse are named: ' + JSON.stringify(named));

const said = /pl\.lock === true \? T\("Locked:"\) \+ " \\"" \+ pl\.name \+ "\\" - " \+ T\("([^"]+)"\)/.exec(html);
assert.ok(said, 'the lock chip answers with a sentence of its own');
const sentence = said[1];
const spoken = named.filter((c) => sentence.includes(c));
assert.ok(spoken.length === 0 || spoken.length === named.length,
  'the lock sentence names none of the blocked chips or all ' + named.length + ' of them, not ' + spoken.length
  + ' (' + JSON.stringify(spoken) + ') while these refuse: ' + JSON.stringify(named.filter((c) => !sentence.includes(c))));
console.log('PASS the lock sentence names none of the ' + named.length + ' chips it blocks, or names them all');
