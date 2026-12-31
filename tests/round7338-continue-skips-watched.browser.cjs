// Continue watching is the card that offers half-watched videos. Its test looked only at the saved
// position, so a history row that is marked watched but still carries a position (a backup import can
// bring one, and Mark unwatched then Undo keeps it) was offered there - the app said "watched" and
// "continue" about the same video at once.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'halfway0001', title: 'still halfway', ts: Date.now() - 60000, t: 600, dur: 1200 },
        { id: 'finished002', title: 'already finished', ts: Date.now() - 120000, t: 600, dur: 1200, done: true }
      ]
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const card = await p.evaluate(() => {
    const w = document.getElementById('continueWrap');
    const l = document.getElementById('continueList');
    return { hidden: !!(w && w.hidden), text: l ? l.textContent : '' };
  });
  assert.match(card.text, /still halfway/, 'the half-watched video is offered: ' + card.text.slice(0, 200));
  assert.ok(!/already finished/.test(card.text), 'the watched video is not offered to continue: ' + card.text.slice(0, 200));
  assert.deepEqual(errors, []);
  console.log('PASS Continue watching leaves out videos already marked watched');
}).catch(e => { console.error(e); process.exitCode = 1; });
