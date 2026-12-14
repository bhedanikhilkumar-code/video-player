// Round 9643 (w2): an empty deck counted itself - "0 cards" on a card with nothing in it.
//
// The recall card's count line had a sentence for one card and a sentence for many, and nothing for none, so a deck
// with no cards in it showed "0 cards" above an empty list. That is a count of nothing - the same shape as the deck
// exchange's "skipped 0 rows" in round 9633, and the card already has the sentence for the state: "No cards yet. Add
// your first question above." is what its own list says.
//
// Rendering every {n} sentence in this lane with a 0 in it is how it was found; the other zeroes in the list are
// guarded by their callers (the shortcut finder shows "No shortcut matches that", a file with no lines is refused
// before it can be counted, and the reader's fault counts are only added when they are non-zero).
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); });
  const count = () => p.evaluate(() => (document.getElementById('rcCount261').textContent || '').replace(/\s+/g, ' ').trim());
  const add = async (q, a) => {
    await p.fill('#rcQ261', q);
    await p.fill('#rcA261', a);
    await p.evaluate(() => document.getElementById('rcSave261').click());
    await p.waitForTimeout(400);
  };

  const empty = await count();
  const none = await p.evaluate(() => window.T('No cards yet. Add your first question above.'));
  assert.equal(empty, none, 'an empty deck says it has no cards: ' + JSON.stringify(empty));
  assert.ok(!/^0\b/.test(empty), 'and never counts zero: ' + JSON.stringify(empty));

  await add('What is one plus one?', 'Two');
  assert.equal(await count(), await p.evaluate(() => window.T('1 card')), 'one card counts as one card');
  await add('What is two plus two?', 'Four');
  assert.equal(await count(), await p.evaluate(() => window.T('{n} cards').replace('{n}', '2')), 'two cards count as two');

  assert.deepEqual(errors, []);
  console.log('PASS an empty deck says it has no cards instead of counting zero');
}).catch((e) => { console.error(e); process.exitCode = 1; });
