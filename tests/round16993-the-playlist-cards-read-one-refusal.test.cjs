// GUARD-BUDGET: 25
// Round 16993 (w2): the playlist and mix cards read a refused write the way the rest of the app does.
//
// Batch two of the sweep to one refusal sentence. The playlist family - every plSay(...) answer and the status lines in the
// playlist, mix, queue-add and search cards - still said the older, shorter wording ("Could not save - the browser would not
// store it. Free some space or allow storage for this site, then try again.") while the notes and lyrics cards say the app's
// one sentence. 32 sites in this family now say it.
//
// A source guard: it reads the assembled page and holds the family's own surfaces, so a later batch landing elsewhere does
// not touch it.
const assert = require('node:assert/strict');
const src = require('./page-source.cjs')();

const LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.';
const SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.';

// every plSay(...) answer in the page
let at = 0, seen = 0;
for (;;) {
  const i = src.indexOf('plSay(', at);
  if (i < 0) break;
  at = i + 6;
  const near = src.slice(i, i + 400);
  if (!near.includes(SHORT) && !near.includes(LONG)) continue;   // a file-export failure has its own sentence
  seen++;
  assert.ok(near.includes(LONG), 'a playlist status line says the app\'s one refusal sentence');
  assert.equal(near.includes(SHORT), false, 'and not the older shorter wording');
}
assert.ok(seen > 0, 'the playlist status lines are not in the page any more, so this guard is looking at nothing');

// the playlist, mix and queue-add cards' own status elements
const ELS = ['lcMsg', 'mxMsg', 'rtMsg', 'lwMsg', 'wvMsg', 'duMsg', 'arMsg', 'ssMsg', 'mpMsg', 'pkMsg', 'spMsg', 'dueMsg', 'wpMsg', 'rdMsg'];
let hits = 0;
for (const el of ELS) {
  for (const q of ["'" + el + "'", '"' + el + '"']) {
    let from = 0;
    for (;;) {
      const i = src.indexOf(q, from);
      if (i < 0) break;
      from = i + q.length;
      const near = src.slice(i, i + 400);
      if (!near.includes(SHORT) && !near.includes(LONG)) continue;
      hits++;
      assert.ok(near.includes(LONG), el + ' says the app\'s one refusal sentence');
      assert.equal(near.includes(SHORT), false, el + ' no longer says the older shorter wording');
    }
  }
}
assert.ok(hits > 0, 'the playlist cards\' status lines are not in the page any more');

console.log('ok round16993 - the playlist family reads one refusal sentence (' + seen + ' status lines, ' + hits + ' card lines)');
